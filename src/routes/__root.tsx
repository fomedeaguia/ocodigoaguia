import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "@tanstack/react-router";
import appStylesHref from "../styles.css?url";

// Meta Pixel (dataset Fome de Águia Event Data). O mesmo pixel roda no
// checkout Kiwify, onde InitiateCheckout e Purchase disparam. Aqui no site
// só PageView e ViewContent: Purchase nunca dispara fora do checkout.
const META_PIXEL_ID = "1397240011746538";
const META_PIXEL_SCRIPT = [
  "!function(f,b,e,v,n,t,s)",
  "{if(f.fbq)return;n=f.fbq=function(){n.callMethod?",
  "n.callMethod.apply(n,arguments):n.queue.push(arguments)};",
  "if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';",
  "n.queue=[];t=b.createElement(e);t.async=!0;",
  "t.src=v;s=b.getElementsByTagName(e)[0];",
  "s.parentNode.insertBefore(t,s)}(window,document,'script',",
  "'https://connect.facebook.net/en_US/fbevents.js');",
  `fbq('init','${META_PIXEL_ID}');`,
  "fbq('track','PageView');",
  "if(window.location.pathname==='/'){",
  "fbq('track','ViewContent',{content_name:'O Código Águia',",
  "content_type:'product',value:29.90,currency:'BRL'});}",
  // Preserva UTM e fbclid da visita nos botões para o checkout Kiwify,
  // para a Meta atribuir a venda ao conjunto que trouxe o clique.
  "document.addEventListener('click',function(ev){",
  "var a=ev.target&&ev.target.closest?",
  "ev.target.closest('a[href*=\"pay.kiwify.com.br\"]'):null;",
  "if(!a)return;",
  "try{var url=new URL(a.href);",
  "var params=new URLSearchParams(window.location.search);",
  "params.forEach(function(value,key){",
  "if((key.indexOf('utm_')===0||key==='fbclid')&&!url.searchParams.has(key)){",
  "url.searchParams.set(key,value);}});",
  "a.href=url.toString();}catch(e){}",
  "},true);",
].join("");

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
        <script dangerouslySetInnerHTML={{ __html: META_PIXEL_SCRIPT }} />
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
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
