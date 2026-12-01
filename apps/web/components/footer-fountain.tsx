/** Keep the bottle still while the liquid ripples and droplets fall from its arcs. */
export function FooterFountain() {
  return (
    <svg
      className="footer-fountain"
      viewBox="0 0 800 1200"
      role="img"
      aria-label="دلستر شیشه کلاسیک با فوران نوشیدنی طلایی از دهانهٔ باز بطری"
    >
      <defs>
        <clipPath id="footer-liquid-clip">
          <rect width="800" height="354" />
        </clipPath>
        <clipPath id="footer-bottle-clip">
          <rect y="354" width="800" height="846" />
        </clipPath>
        <filter
          id="footer-liquid-ripple"
          x="-5%"
          y="-8%"
          width="110%"
          height="116%"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.016 0.035"
            numOctaves="2"
            seed="8"
            result="noise"
          >
            <animate
              attributeName="baseFrequency"
              values="0.016 0.035;0.022 0.05;0.016 0.035"
              dur="2.4s"
              repeatCount="indefinite"
            />
          </feTurbulence>
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="12"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <radialGradient id="footer-drop" cx="30%" cy="25%">
          <stop offset="0" stopColor="#fff5bc" />
          <stop offset="0.45" stopColor="#f9be34" />
          <stop offset="1" stopColor="#b6620e" stopOpacity="0.8" />
        </radialGradient>
      </defs>
      <image
        href="/assets/brand/delster-classic-fountain-v1.webp"
        width="800"
        height="1200"
        clipPath="url(#footer-bottle-clip)"
      />
      <g clipPath="url(#footer-liquid-clip)">
        <image
          className="footer-liquid"
          href="/assets/brand/delster-classic-fountain-v1.webp"
          width="800"
          height="1200"
        />
      </g>
      <g
        className="footer-droplets"
        fill="url(#footer-drop)"
        aria-hidden="true"
      >
        {[
          "M 100,220 Q 50,280 60,470",
          "M 160,130 Q 50,160 30,360",
          "M 610,45 Q 730,50 760,260",
          "M 700,205 Q 790,260 755,500",
          "M 580,190 Q 650,250 620,430",
          "M 270,55 Q 220,100 230,280",
          "M 450,60 Q 490,120 510,270",
          "M 690,315 Q 720,390 690,550",
        ].map((path, index) => (
          <ellipse key={path} rx={4 + (index % 3)} ry={7 + (index % 3)}>
            <animateMotion
              path={path}
              dur={`${1.25 + index * 0.09}s`}
              begin={`${-index * 0.31}s`}
              repeatCount="indefinite"
              calcMode="spline"
              keyTimes="0;1"
              keySplines="0.4 0 1 1"
            />
            <animate
              attributeName="opacity"
              values="0;0.9;0.8;0"
              keyTimes="0;0.12;0.65;1"
              dur={`${1.25 + index * 0.09}s`}
              begin={`${-index * 0.31}s`}
              repeatCount="indefinite"
            />
          </ellipse>
        ))}
      </g>
    </svg>
  );
}
