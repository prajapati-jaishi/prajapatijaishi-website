# Step 9.3.4b

The normal and 3D games share a version 1 checkpoint reader. The account client verifies the owner, checks the selected started match and game version, and uses the server revision for save and completion. The server continues to store unverified JSON. The browser checks the envelope and reconstructs the engine before switching to cloud play. These checks protect the game client and do not certify scores.

## Supported saves

Quick Matches and Super Overs support single chases and two innings. Restore starts at a delivery boundary. The engine regenerates kits and difficulty settings, reconnects the bowler references and drops transient timers. Saved commentary is rendered as text. The panel retains up to ten commentary lines on upload and substitutes match boundary counts for guest career totals. The existing 32 KiB limit applies. Unsupported schemas, player photos, daily challenges and tournament checkpoints remain local.

## Verification

Run `node --test backend/central/*.test.mjs` with Node 22 or later. The engine tests run the actual inline scripts with browser and timer stubs. Before release, verify canvas rendering, audio, touch controls and page visibility on target browsers with a private staging account. Deploy the revision-aware completion endpoint before releasing the panel. Legacy status-only completion requests remain supported for existing clients.
