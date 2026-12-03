import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Script from "next/script";
import ClientShell from "@/components/ClientShell";

// GA4 test property "clother-app" — feeds the v2 AI-insights pull (GA Data API) during testing.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-HSD4RXE8DL";

// Every page gets a real <title> ("Pricing | SaaSify"); routes set their own in their layout.js.
// Without titles, GA4 and search results showed every page unnamed.
export const metadata = {
  metadataBase: new URL("https://saas-nextjs-flax.vercel.app"),
  title: { default: "SaaSify — All-in-one platform to run and scale your SaaS", template: "%s | SaaSify" },
  description: "Streamline your workflow with analytics, automation and security in one SaaS platform. Start a 14-day free trial.",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Preta context is delivered as a COOKIE (data-ctx-cookie), not a window variable.
//
// Nothing is read or signed in this layout any more. The signing already happens where it
// should — in our own backend, which returns `preta_token` from /auth/login, /auth/signup
// and /users/preta-token (saas-backend/src/routes/auth.js, users.js). The browser writes
// that token into the `preta_ctx` cookie via src/lib/preta-cookie.js, and the loader reads
// it there. The private key therefore stays in one place instead of two.
//
// What this buys over the old data-ctx-var setup:
//   • this layout no longer calls cookies(), so pages can render statically / be CDN-cached
//     — a cookie travels with the visitor, a printed variable travels with the page, and a
//     cached page would hand the next visitor a stale token;
//   • the loader can start its edge decision immediately. With data-ctx-var it first has to
//     confirm the variable is actually populated (edgeDecisionCanStartNow in core/edge.js)
//     and skips the early start when it is not; a cookie is readable synchronously, so that
//     check always passes.
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* The Preta anti-flicker snippet used to sit here: it set opacity:0 on <html> and
            waited up to 1500 ms for the loader to reveal the page. It worked, but the cost was
            the whole site being invisible for ~380–680 ms of every load — this site was being
            held back so Preta could catch up.

            Removed deliberately. Preta now places its elements during parse, from a decision
            persisted by the previous load, so they land in the same paint as the site's own
            content instead of after it. Nothing has to be hidden for that to look right.

            Preta's own two hides are off as well: the /boot opacity hide and the loader's
            800 ms one are both governed by the `anti_flicker` flag, now false. Turning that
            flag back on is what brings hiding back — this snippet does not need to return. */}
        {/* No context <script> here any more. The signed JWT lives in the `preta_ctx`
            cookie, written by src/lib/preta-cookie.js from the token our backend returns,
            and the loader reads it from there itself.

            window.pretaUser is also gone. It only ever fed the LEGACY client-side
            targeting path, and naming a ctx attribute puts the loader in edge-evaluate
            mode, where the decision is made server-side and checkTargeting() is never
            called. Restore it here if this site is ever moved off edge evaluation. */}
        {/* Preta loader — v2, context via cookie (data-ctx-cookie). */}
        {/* <script
          src="https://loader-v2.pretasystems.com/boot?d=saas-nextjs-flax.vercel.app"
          defer
          data-api="https://app.pretasystems.com/v2/api"
          data-ctx-cookie="preta_ctx"
        ></script> */}
        {/* Preta boot loader — context via cookie. The cookie name here must match
            PRETA_COOKIE in src/lib/preta-cookie.js and the name registered in the
            dashboard's onboarding step, or the loader finds nothing and every visitor
            looks anonymous. */}
        {/* data-debug: turns on the loader's log() output (it is silent otherwise), so the
            console shows which elements were fetched, matched and injected. Debugging aid on
            this test site only — remove it before this pattern reaches a customer page. */}
        {/* THE HANDSHAKE. Measured on a cold visit, the first request to the loader spends
            145 ms (tcp 66 + tls 79) on a TCP+TLS handshake that exists only because the loader
            is a different origin. A preconnect cannot remove that, only start it earlier —
            worth 21-93 ms, because the parser reaches the tags below at ~byte 2200 rather than
            at header time.

            NO crossOrigin. A preconnect carrying crossorigin opens an ANONYMOUS connection,
            while a plain <script src> needs a credentialed one — different pools, so the warmed
            socket goes unused and the handshake is paid anyway. That was live on this page and
            cost the whole benefit: tcp=150 ms, tls=81 ms with the preconnect present, 0 ms once
            the attribute was removed. */}
        {/* PERFORMANCE TEST (Preta-auto-test, Dec 2026): this site now loads the TIMEZONE TEST
            loader (timezone-test-loader, a workers.dev-only test worker with its own KV) instead
            of production loader-v2. That bundle carries the passive performance marks
            (preta:element-inserted / preta:element-visible + elementtiming). Same two-tag form and
            cookie context as before; data-api is v2, because this test worker builds its config
            from the v2 dashboard (production below was on v4).
            TO RESTORE PRODUCTION: delete the three timezone-test-loader tags below and uncomment
            the "Production loader-v2" block under them. */}
        <link rel="preconnect" href="https://timezone-test-loader.pushkarnagwekar.workers.dev" />
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="https://timezone-test-loader.pushkarnagwekar.workers.dev/config?d=saas-nextjs-flax.vercel.app"></script>
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script
          src="https://timezone-test-loader.pushkarnagwekar.workers.dev/l/pretaloader.js?d=saas-nextjs-flax.vercel.app"
          data-api="https://app.pretasystems.com/v2/api"
          data-ctx-cookie="preta_ctx"
          data-debug="true"
        ></script>

        {/* TWO TAGS, NOT /boot. This is the change that closed the first-load gap.

            /boot was one small script whose entire job was to NAME these two URLs and stamp a
            few window.PRETA_* values. That made it a gate: nothing of ours could begin until it
            returned. Measured, that serial step cost roughly the whole of /boot — the single
            largest item in the cold-start gap. Preloading the two files helped their DOWNLOADS
            start early but did not remove the gate, because the loader still could not run
            until /boot's script appended it.

            Naming them here removes the gate entirely: the browser's preload scanner starts
            both with the document, and the worker now emits the paint stamps (PRETA_POLICIES,
            PRETA_DECISION, PRETA_CFGIDS, PRETA_CFGV) from /config instead of /boot.

            ORDER MATTERS AND IS NOT COSMETIC. The bundle reads window.PRETA_CONFIG as it
            initialises, so config has to have executed first. Two ordinary <script> tags give
            exactly that: they download in parallel and execute in document order. Do not add
            `async` — it would let the bundle run first and find no config, and the elements
            would simply not paint. `defer` is wrong for the opposite reason: it runs after the
            parser is done, which is precisely the moment we are trying to be earlier than.

            data-* live on the LOADER tag: that is the one the bundle finds via
            document.currentScript. Putting them on the config tag would silently lose them —
            the loader would fall back to the default API host and every visitor would look
            anonymous. */}
        {/* Production loader-v2 — to restore, uncomment these three tags and remove the
            timezone-test-loader tags above.
        <link rel="preconnect" href="https://loader-v2.pretasystems.com" />
        <script src="https://loader-v2.pretasystems.com/config?d=saas-nextjs-flax.vercel.app"></script>
        <script
          src="https://loader-v2.pretasystems.com/l/pretaloader.js?d=saas-nextjs-flax.vercel.app"
          data-api="https://app.pretasystems.com/v4/api"
          data-ctx-cookie="preta_ctx"
          data-debug="true"
        ></script>
        */}

        {/* Timezone test loader — restore this if the timezone test needs to run again.
        <link rel="preconnect" href="https://timezone-test-loader.pushkarnagwekar.workers.dev" />
        <script
          src="https://timezone-test-loader.pushkarnagwekar.workers.dev/boot?d=saas-nextjs-flax.vercel.app"
          data-api="https://app.pretasystems.com/v1/api"
          data-ctx-cookie="preta_ctx"
          data-debug="true"
        ></script> */}

      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {/* App-shell wrapper the loader keys off. Do NOT remove it (see a11c11c, reverted).
            The App Router does not emit #__next the way the Pages Router does, so this supplies
            it deliberately, and two separate things depend on it:

            1. Banner layout. The loader looks for a recognised shell to push down for banner
               space ('.application-main, ytd-app, #root, #__next, main[role="main"], #content'
               — see loader-src/injectors/banner.js). With none, it falls back to body-level
               positioning: the banner mounts position:relative as <body>'s FIRST child, so
               hydration removing it collapses the space and the navbar visibly jumps.

            2. Every element's targetSelector. Selectors are structural paths
               ('body > div:nth-of-type(2) > main > section…'), so deleting a wrapper shifts all
               of them. Measured while it was commented out: #__next absent and ALL NINE
               selectors matched zero nodes. Elements only still appeared through the injectors'
               anchorText fallback, which runs later — early-inject dropped from 8 elements to
               1, and paint slipped from ~+8ms to +24–41ms after FCP.

            If the shell ever has to change, re-record the element selectors along with it. */}
        <div id="__next">
          <ClientShell>{children}</ClientShell>
        </div>
        {/* GA4 loads afterInteractive, so it never sits in front of the Preta tags above.
            App Router route changes are counted by GA4's enhanced measurement (history
            events), so no manual page_view calls are needed. */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
          strategy="afterInteractive"
        />
        <Script id="ga4-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
        </Script>
      </body>
    </html>
  );
}
