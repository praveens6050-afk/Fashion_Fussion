# Fashion Fussion AI customer support

The customer support widget uses the existing `support_tickets` and `support_ticket_messages` records. The AI assistant replies inside the same Customer Support ticket. Customers can request a live Customer Care agent at any time; seller-specific tickets remain on their existing seller-support path.

## Architecture

- Customer browser authenticates with the existing Supabase session.
- The browser calls `POST /api/support-ai` with its Supabase access token and ticket ID.
- The Cloudflare Pages Function verifies the token through Supabase Auth and uses the customer's own token for ticket, message and order reads.
- Cloudflare Workers AI runs `@cf/meta/llama-3.1-8b-instruct`.
- A guarded Supabase RPC saves the AI reply as sender role `bot`.
- The existing live-agent handoff stays available. If the ticket is already in human mode, the endpoint does not generate an AI reply.

No AI provider key or Supabase service-role key is exposed in browser code.

## Required setup

1. Apply `supabase/migrations/20261130120000_fashion_fussion_ai_support.sql` to the existing Supabase project. Review it first and apply through the project's normal migration workflow.
2. In Cloudflare Dashboard, open **Workers & Pages → your customer Pages project → Settings → Bindings → Add → Workers AI**.
3. Set the binding variable name to exactly `AI`, save it for Production (and Preview if testing there), then redeploy the Pages project. Pages Functions support Workers AI through this dashboard binding.
4. Confirm the Pages deployment includes `customer-panel/functions/api/support-ai.js` as a Pages Function and that the route responds at `/api/support-ai`.

The existing customer Supabase configuration uses the project URL and publishable key. The function reads those from Cloudflare environment variables named `SUPABASE_URL` and `SUPABASE_ANON_KEY`. Set them in Pages **Settings → Variables and Secrets** for Production and Preview. Use the existing project URL and publishable key; never use a service-role/secret key here.

## Free usage

Cloudflare Workers AI currently includes a free daily allowance of 10,000 Neurons. Usage above the free allocation requires a paid Workers plan; on the Free plan, requests stop when the daily allowance is exceeded. Monitor usage in the Cloudflare AI dashboard. Do not enable paid billing if the project must remain free.

The Supabase RPC also limits AI requests to 20 per authenticated customer per hour. This is a safety limit, not a guarantee that Cloudflare usage will stay under the daily free allowance.

## Safety and limitations

- The assistant gives guidance only; it cannot cancel orders, issue refunds, change addresses, approve returns or contact couriers.
- It only receives the authenticated customer's ticket conversation and the order linked to that ticket.
- It must never ask for OTP, UPI PIN, CVV, card PIN or passwords.
- Uncertain cases should be handed to Customer Care.
- Test in a preview environment first, including English, Hindi/Hinglish, order questions, payment safety, unknown questions, and live-agent handoff.
