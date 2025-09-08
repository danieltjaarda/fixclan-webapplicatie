import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const functionName = searchParams.get('function')
    const medewerkerId = searchParams.get('medewerker_id')

    if (!functionName) {
      return NextResponse.json({ error: 'Function name is required' }, { status: 400 })
    }

    // Haal authorization header op
    const authorization = request.headers.get('Authorization')
    if (!authorization) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401 })
    }

    // Bouw de URL voor de GET request
    const edgeUrl = `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/${functionName}?medewerker_id=${medewerkerId}`
    
    // Roep Edge Function aan via directe fetch met user's token
    const response = await fetch(edgeUrl, {
      method: 'GET',
      headers: {
        'Authorization': authorization,
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      throw new Error(`Edge function responded with status: ${response.status}`)
    }

    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    console.error('API route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const functionName = searchParams.get('function')
    const body = await request.json()

    if (!functionName) {
      return NextResponse.json({ error: 'Function name is required' }, { status: 400 })
    }

    // Haal authorization header op
    const authorization = request.headers.get('Authorization')
    if (!authorization) {
      return NextResponse.json({ error: 'Authorization header required' }, { status: 401 })
    }

    // Roep Edge Function aan via directe fetch voor POST
    const edgeUrl = `https://htxfjdakfwpclvicxtrd.supabase.co/functions/v1/${functionName}`
    
    const response = await fetch(edgeUrl, {
      method: 'POST',
      headers: {
        'Authorization': authorization,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    if (!response.ok) {
      throw new Error(`Edge function responded with status: ${response.status}`)
    }

    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    console.error('API route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
