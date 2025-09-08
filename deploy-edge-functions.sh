#!/bin/bash

# Deploy Edge Functions Script
# Dit script deployed de Supabase edge functions

echo "🚀 Deploying Supabase Edge Functions..."

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI is not installed. Please install it first:"
    echo "npm install -g supabase"
    exit 1
fi

# Check if we're in the right directory
if [ ! -d "supabase/functions" ]; then
    echo "❌ supabase/functions directory not found. Make sure you're in the project root."
    exit 1
fi

echo "📦 Deploying generate-invoice-pdf function..."
supabase functions deploy generate-invoice-pdf

if [ $? -eq 0 ]; then
    echo "✅ generate-invoice-pdf deployed successfully!"
else
    echo "❌ Failed to deploy generate-invoice-pdf"
    exit 1
fi

echo "📦 Deploying send-email function..."
supabase functions deploy send-email

if [ $? -eq 0 ]; then
    echo "✅ send-email deployed successfully!"
else
    echo "❌ Failed to deploy send-email"
    exit 1
fi

echo "📦 Deploying send-sms function..."
supabase functions deploy send-sms

if [ $? -eq 0 ]; then
    echo "✅ send-sms deployed successfully!"
else
    echo "❌ Failed to deploy send-sms"
    exit 1
fi

echo ""
echo "🎉 All edge functions deployed successfully!"
echo ""
echo "📝 Next steps:"
echo "1. Set up environment variables in Supabase dashboard"
echo "2. Test the functions via the Supabase dashboard or your app"
echo "3. Check function logs for any issues"
echo ""
echo "🔧 Environment variables needed:"
echo "- SUPABASE_URL (automatically set)"
echo "- SUPABASE_SERVICE_ROLE_KEY (automatically set)"
echo "- RESEND_API_KEY (for email functionality)"
echo "- TWILIO_ACCOUNT_SID (for SMS functionality)"
echo "- TWILIO_AUTH_TOKEN (for SMS functionality)"
echo ""
