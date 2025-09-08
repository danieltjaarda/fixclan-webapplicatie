import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { Resend } from 'resend'

const RESEND_API_KEY = 're_gPkniLrr_9cT4RgK8D9pdngHPGnpiRc2c'
const FROM_ADDRESS = 'FixClan <send@fixclan.com>'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Check authentication and admin role
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check if user is admin (either through medewerker record or workspace owner)
    const { data: adminCheck } = await supabase
      .from('medewerkers')
      .select('role')
      .eq('auth_user_id', user.id)
      .eq('role', 'admin')
      .single()

    // If no admin record, check if user is workspace owner (created medewerkers)
    if (!adminCheck) {
      const { data: hasCreatedMedewerkers } = await supabase
        .from('medewerkers')
        .select('id')
        .eq('user_id', user.id)
        .limit(1)

      if (!hasCreatedMedewerkers || hasCreatedMedewerkers.length === 0) {
        return NextResponse.json({ error: 'Alleen admins kunnen medewerkers uitnodigen' }, { status: 403 })
      }
    }

    const body = await request.json()
    const { naam, email, uurtarief, telefoon } = body

    if (!naam || !email || !uurtarief) {
      return NextResponse.json({ error: 'Naam, email en uurtarief zijn verplicht' }, { status: 400 })
    }

    // Check if email already exists
    const { data: existingMedewerker } = await supabase
      .from('medewerkers')
      .select('id, status')
      .eq('email', email)
      .eq('user_id', user.id)
      .single()

    if (existingMedewerker) {
      if (existingMedewerker.status === 'actief') {
        return NextResponse.json({ error: 'Er bestaat al een actieve medewerker met dit emailadres' }, { status: 400 })
      } else if (existingMedewerker.status === 'uitgenodigd') {
        return NextResponse.json({ error: 'Er is al een uitnodiging verstuurd naar dit emailadres' }, { status: 400 })
      }
    }

    // Generate invitation token (simple random string)
    const invitationToken = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('')

    // Create medewerker record
    const { data: medewerker, error: createError } = await supabase
      .from('medewerkers')
      .insert([{
        user_id: user.id,
        naam,
        email,
        telefoon: telefoon || null,
        uurtarief: parseFloat(uurtarief),
        klant_uurtarief: parseFloat(uurtarief) * 1.5, // Default markup
        btw_percentage: 21,
        role: 'monteur',
        status: 'uitgenodigd',
        uitnodiging_token: invitationToken,
        uitnodiging_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
        actief: true,
        is_standaard: false
      }])
      .select()
      .single()

    if (createError) {
      throw createError
    }

    // Send invitation email
    const resend = new Resend(RESEND_API_KEY)
    const activationLink = `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/activate/${invitationToken}`

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #ea580c;">Uitnodiging voor FixClan</h2>
        <p>Hallo ${naam},</p>
        <p>Je bent uitgenodigd om deel te nemen aan het FixClan reparatie systeem als monteur.</p>
        <p>Klik op de onderstaande link om je account te activeren en je wachtwoord in te stellen:</p>
        <a href="${activationLink}" style="display: inline-block; background-color: #ea580c; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0;">Account Activeren</a>
        <p>Deze link is 7 dagen geldig.</p>
        <p>Met vriendelijke groet,<br>Het FixClan Team</p>
        <hr style="margin: 20px 0; border: none; border-top: 1px solid #e5e5e5;">
        <p style="color: #666; font-size: 12px;">Als je deze email niet verwacht had, kun je deze veilig negeren.</p>
      </div>
    `

    const { error: emailError } = await resend.emails.send({
      from: FROM_ADDRESS,
      to: email,
      subject: 'Uitnodiging voor FixClan - Account Activeren',
      html: emailHtml
    })

    if (emailError) {
      console.error('Failed to send invitation email:', emailError)
      // Don't fail the request if email fails
    }

    return NextResponse.json({
      success: true,
      message: `Uitnodiging verstuurd naar ${email}`,
      medewerker: {
        id: medewerker.id,
        naam: medewerker.naam,
        email: medewerker.email,
        status: medewerker.status
      }
    })

  } catch (error: any) {
    console.error('Error inviting medewerker:', error)
    return NextResponse.json({ 
      error: 'Fout bij uitnodigen van medewerker: ' + error.message 
    }, { status: 500 })
  }
}