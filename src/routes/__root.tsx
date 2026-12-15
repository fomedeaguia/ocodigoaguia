import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "@tanstack/react-router";
import appStylesHref from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { property: "og:site_name", content: "O Código Águia" },
      { property: "og:locale", content: "pt_BR" },
    ],
  }),
  component: Root,
});

export const links = () => [
  {
    rel: "stylesheet",
    href: appStylesHref,
  },
];

function Root() {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
        <link rel="stylesheet" href={appStylesHref} />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://www.youtube-nocookie.com" />
        <script dangerouslySetInnerHTML={{ __html: "(function(){var loaded=false;function load(){if(loaded)return;loaded=true;var s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3852156013923150';document.head.appendChild(s);}window.addEventListener('load',function(){setTimeout(load,2500);});['pointerdown','keydown','scroll'].forEach(function(e){window.addEventListener(e,load,{once:true,passive:true});});})();" }} />
      </head>
      <body>
        <Outlet />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
