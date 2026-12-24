/**
 * Stylized couple matching the museum reference:
 * - Tall man: messy black hair, white button-down shirt, black crossbody bag, black trousers, white sneakers
 * - Short woman: wavy rose-pink hair, cream blouse, grey-blue wide-leg jeans, white sneakers
 * Supports poses: "kneel" (proposing roses), "walk-away" (holding hands down corridor), "side-view" (admiring art).
 */
export function MuseumCouple({
  pose,
  walking = false,
  hasBouquet = false,
  lookAt = "center",
  className = "",
}: {
  pose: "kneel" | "walk-away" | "side-view" | "view-photo";
  walking?: boolean;
  hasBouquet?: boolean;
  lookAt?: "center" | "left" | "right";
  className?: string;
}) {
  if (pose === "kneel") {
    return (
      <svg
        width="250"
        height="195"
        viewBox="0 0 250 195"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`select-none overflow-visible drop-shadow-[0_14px_20px_rgba(0,0,0,0.35)] ${className}`}
        aria-hidden
      >
        {/* Floor shadows */}
        <ellipse cx="92" cy="182" rx="46" ry="8" fill="rgba(40,20,25,0.22)" />
        <ellipse cx="182" cy="182" rx="30" ry="7" fill="rgba(40,20,25,0.2)" />

        {/* === TALL MAN KNEELING (left) === */}
        <g>
          {/* Back kneeling leg (black trousers) */}
          <path d="M84 128 L68 172 L46 172" stroke="#16141a" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
          {/* Back sneaker */}
          <ellipse cx="42" cy="175" rx="11" ry="6" fill="#f7f5f2" />
          {/* Front bent knee leg */}
          <path d="M90 128 L120 132 L118 174" stroke="#1f1c24" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
          {/* Front sneaker */}
          <ellipse cx="122" cy="177" rx="13" ry="6" fill="#ffffff" />

          {/* White shirt torso */}
          <path d="M74 72 C74 62, 102 62, 104 74 L106 128 L72 128 Z" fill="#f8f6f2" />
          {/* Black crossbody bag strap */}
          <path d="M79 66 L102 124" stroke="#17151b" strokeWidth="5" />
          {/* Outstretched arms holding red rose bouquet */}
          <path d="M98 79 L142 84" stroke="#f8f6f2" strokeWidth="12" strokeLinecap="round" />
          <path d="M142 84 L152 82" stroke="#e9c4ae" strokeWidth="8" strokeLinecap="round" />

          {/* Head + messy black hair */}
          <circle cx="92" cy="50" r="14" fill="#efd0bc" />
          <path
            d="M77 48 C76 32, 108 30, 108 46 C105 40, 96 38, 88 42 C82 40, 79 44, 77 48 Z"
            fill="#19161d"
          />
          <path d="M79 40 Q86 30 98 33 Q106 31 107 42" stroke="#19161d" strokeWidth="5" strokeLinecap="round" />

          {/* Bouquet of red roses */}
          <g transform="translate(144, 58)">
            <polygon points="4,24 22,24 17,44 9,44" fill="#d8c3a5" />
            <circle cx="5" cy="18" r="6" fill="#be2646" />
            <circle cx="13" cy="14" r="7" fill="#d43054" />
            <circle cx="21" cy="19" r="6" fill="#b82141" />
            <circle cx="10" cy="21" r="5" fill="#e04868" />
            <circle cx="17" cy="22" r="5" fill="#cf2c4f" />
            <circle cx="13" cy="9" r="4" fill="#e86a85" />
          </g>
        </g>

        {/* === SHORT WOMAN STANDING (right) === */}
        <g>
          {/* Wide-leg blue-grey jeans */}
          <path d="M170 108 L164 176 L177 176 L181 124 L185 176 L198 176 L192 108 Z" fill="#4f586b" />
          {/* Sneakers */}
          <ellipse cx="170" cy="179" rx="11" ry="5.5" fill="#ffffff" />
          <ellipse cx="192" cy="179" rx="11" ry="5.5" fill="#f2f0ec" />

          {/* Cream blouse */}
          <path d="M171 78 C171 71, 191 71, 191 78 L194 110 L168 110 Z" fill="#f6efe7" />
          {/* Slight waist tuck */}
          <rect x="170" y="106" width="22" height="5" rx="2" fill="#3f4758" />
          {/* Arm slightly lifted */}
          <path d="M172 82 L162 96" stroke="#f6efe7" strokeWidth="8.5" strokeLinecap="round" />

          {/* Head + wavy rose-pink hair */}
          <circle cx="180" cy="58" r="12" fill="#f2d5c4" />
          <path
            d="M167 59 C165 42, 196 41, 195 59 C199 70, 200 84, 193 92 C188 84, 189 72, 187 62 C180 57, 173 56, 167 59 Z"
            fill="#c97489"
          />
          <path
            d="M190 54 C196 64, 198 76, 192 86"
            stroke="#a8556a"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      </svg>
    );
  }

  // True upright 3/4 side-profile pose: BOTH bodies & faces turn cleanly to watch the wall photo!
  // Drawn facing RIGHT; mirrored horizontally via scaleX(-1) when lookAt === "left".
  if (pose === "view-photo" && (lookAt === "left" || lookAt === "right")) {
    const faceLeft = lookAt === "left";
    return (
      <svg
        width="176"
        height="196"
        viewBox="0 0 176 196"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`select-none overflow-visible drop-shadow-[0_12px_18px_rgba(0,0,0,0.42)] ${className}`}
        style={{
          transform: faceLeft ? "scaleX(-1)" : "scaleX(1)",
          transition: "transform 300ms ease",
        }}
        aria-hidden
      >
        {/* Floor shadows */}
        <ellipse cx="62" cy="184" rx="28" ry="6.5" fill="rgba(25,10,16,0.3)" />
        <ellipse cx="106" cy="184" rx="24" ry="6" fill="rgba(25,10,16,0.26)" />

        {/* === TALL MAN (profile facing RIGHT, looking up toward the wall photo) === */}
        <g>
          {/* Legs in slight relaxed stance facing right */}
          <path d="M56 112 L50 176" stroke="#15131a" strokeWidth="16" strokeLinecap="round" />
          <path d="M64 112 L72 176" stroke="#221f28" strokeWidth="16" strokeLinecap="round" />
          {/* Right-facing sneakers */}
          <path d="M44 176 Q54 174 63 180 L45 182 Z" fill="#f2f0ec" />
          <path d="M65 176 Q78 174 86 180 L66 182 Z" fill="#ffffff" />

          {/* White button-down shirt torso (profile) */}
          <path d="M46 58 C46 48, 72 48, 74 58 L72 116 L48 116 Z" fill="#f8f6f2" />
          {/* Shirt collar + shadow */}
          <path d="M66 52 L74 62" stroke="#dfd8cf" strokeWidth="2" />
          {/* Black crossbody bag & strap */}
          <path d="M54 52 L68 110" stroke="#18151d" strokeWidth="4.6" />
          <rect x="38" y="92" width="16" height="22" rx="4" fill="#18151d" />
          {/* Arm gently reaching forward to hold her hand */}
          <path d="M68 68 Q82 86 88 102" stroke="#f8f6f2" strokeWidth="9.5" strokeLinecap="round" />
          <circle cx="89" cy="103" r="4" fill="#eccab4" />

          {/* Head turned in profile facing RIGHT and tilted gently UP toward the painting! */}
          <g style={{ transformOrigin: "62px 46px", transform: "rotate(-10deg)" }}>
            <circle cx="62" cy="34" r="13.5" fill="#efd0bc" />
            {/* Profile nose + chin pointing RIGHT */}
            <path d="M74 30 L79 36 L74 39 L73 43 L66 44" fill="#efd0bc" />
            {/* Eye looking up-right at photo */}
            <circle cx="71" cy="32" r="1.8" fill="#1b1820" />
            {/* Soft smile */}
            <path d="M70 40 Q73 41 75 39" stroke="#9e6d5a" strokeWidth="1.5" strokeLinecap="round" />
            {/* Messy black hair wrapping back & top */}
            <path
              d="M48 38 C46 20, 68 16, 75 26 C68 23, 59 26, 56 38 C53 43, 50 43, 48 38 Z"
              fill="#19161d"
            />
          </g>
        </g>

        {/* === SHORT WOMAN (right beside him, profile facing RIGHT, looking UP at the photo!) === */}
        <g>
          {/* Wide-leg blue-grey jeans */}
          <path d="M100 118 L96 176" stroke="#4b5568" strokeWidth="14.5" strokeLinecap="round" />
          <path d="M106 118 L113 176" stroke="#5b667d" strokeWidth="14.5" strokeLinecap="round" />
          {/* Right-facing sneakers */}
          <path d="M90 176 Q100 174 108 180 L91 182 Z" fill="#f3f1ed" />
          <path d="M106 176 Q117 174 125 180 L107 182 Z" fill="#ffffff" />

          {/* Cream blouse torso (profile) */}
          <path d="M94 78 C94 69, 116 69, 117 78 L116 120 L95 120 Z" fill="#f5ede4" />
          {/* Arm reaching back to hold his hand */}
          <path d="M98 85 Q92 96 89 103" stroke="#f5ede4" strokeWidth="8" strokeLinecap="round" />

          {/* Holding red rose bouquet in front of her toward the painting */}
          {hasBouquet && (
            <g transform="translate(114, 72) rotate(12)">
              <polygon points="4,20 18,20 13,35 8,35" fill="#d8c3a5" />
              <circle cx="5" cy="15" r="5" fill="#be2646" />
              <circle cx="11" cy="11" r="6" fill="#d43054" />
              <circle cx="17" cy="16" r="5" fill="#b82141" />
              <circle cx="10" cy="17" r="4" fill="#e04868" />
            </g>
          )}

          {/* Head in profile facing RIGHT and tilted UP toward the painting! */}
          <g style={{ transformOrigin: "105px 68px", transform: "rotate(-12deg)" }}>
            <circle cx="105" cy="56" r="11.5" fill="#f3d6c4" />
            {/* Profile nose pointing RIGHT */}
            <path d="M115 53 L120 58 L115 61 L114 64 L108 65" fill="#f3d6c4" />
            {/* Eye looking up-right at photo */}
            <circle cx="113" cy="54" r="1.6" fill="#2c161e" />
            {/* Soft blush & smile */}
            <circle cx="111" cy="59" r="2.2" fill="#e894a8" opacity="0.55" />
            {/* Flowing wavy rose-pink hair cascading down back */}
            <path
              d="M93 58 C91 42, 112 40, 115 49 C108 48, 102 52, 101 64 C99 78, 97 96, 89 108 C83 96, 85 74, 93 58 Z"
              fill="#c97489"
            />
            <path
              d="M95 62 Q92 80 90 98"
              stroke="#a8566b"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="96" cy="51" r="2.6" fill="#f0d799" />
          </g>
        </g>
      </svg>
    );
  }

  const headShiftX = lookAt === "left" ? -5 : lookAt === "right" ? 5 : 0;
  const headShiftY = lookAt === "center" ? 0 : -2;
  const headRot = lookAt === "left" ? -10 : lookAt === "right" ? 10 : 0;
  const headTransition = "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)";

  // "walk-away" & "side-view" (standing side-by-side holding hands, viewed from behind admiring the wall)
  return (
    <svg
      width="176"
      height="196"
      viewBox="0 0 176 196"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none overflow-visible drop-shadow-[0_12px_18px_rgba(0,0,0,0.38)] ${
        walking ? "animate-couple-bob" : ""
      } ${className}`}
      aria-hidden
    >
      {/* Floor shadows */}
      <ellipse cx="62" cy="184" rx="28" ry="6.5" fill="rgba(25,10,16,0.28)" />
      <ellipse cx="114" cy="184" rx="24" ry="6" fill="rgba(25,10,16,0.25)" />

      {/* === TALL MAN (left, back view) === */}
      <g>
        <path
          d="M46 112 L43 176"
          stroke="#15131a"
          strokeWidth="17"
          strokeLinecap="round"
          style={{ transformOrigin: "46px 112px" }}
          className={walking ? "animate-leg-swing-a" : ""}
        />
        <path
          d="M68 112 L71 176"
          stroke="#1e1b24"
          strokeWidth="17"
          strokeLinecap="round"
          style={{ transformOrigin: "68px 112px" }}
          className={walking ? "animate-leg-swing-b" : ""}
        />
        {/* Sneakers */}
        <ellipse cx="44" cy="180" rx="10" ry="5" fill="#f7f5f2" />
        <ellipse cx="71" cy="180" rx="10" ry="5" fill="#ffffff" />

        {/* White shirt */}
        <path d="M36 58 C36 46, 80 46, 80 58 L77 116 L39 116 Z" fill="#f8f6f2" />
        {/* Shirt folds */}
        <path d="M58 58 L58 112" stroke="#e4ded6" strokeWidth="1.5" />
        {/* Crossbody bag strap + pouch */}
        <path d="M74 52 L42 108" stroke="#18151d" strokeWidth="4.8" />
        <rect x="33" y="96" width="15" height="22" rx="4" fill="#18151d" />
        {/* Right arm reaching over to hold her hand */}
        <path d="M77 64 Q85 88 86 106" stroke="#f8f6f2" strokeWidth="10" strokeLinecap="round" />
        <g
          style={{
            transformOrigin: "58px 46px",
            transform: `translate(${headShiftX}px, ${headShiftY}px) rotate(${headRot}deg)`,
            transition: headTransition,
          }}
        >
          {/* Head + messy black hair */}
          <circle cx="58" cy="34" r="14.5" fill="#1b1820" />
          <path d="M44 36 C41 20, 75 18, 72 36" fill="#221e28" />
          <ellipse cx="58" cy="48" rx="6" ry="3.5" fill="#e8c7b2" />
          {lookAt === "left" && <ellipse cx="44" cy="38" rx="3.2" ry="4.5" fill="#eccab4" />}
          {lookAt === "right" && <ellipse cx="72" cy="38" rx="3.2" ry="4.5" fill="#eccab4" />}
        </g>
      </g>

      {/* === SHORT WOMAN (right, noticeably shorter, back view) === */}
      <g>
        <path
          d="M104 118 L100 176"
          stroke="#4b5568"
          strokeWidth="15"
          strokeLinecap="round"
          style={{ transformOrigin: "104px 118px" }}
          className={walking ? "animate-leg-swing-b" : ""}
        />
        <path
          d="M123 118 L127 176"
          stroke="#59647a"
          strokeWidth="15"
          strokeLinecap="round"
          style={{ transformOrigin: "123px 118px" }}
          className={walking ? "animate-leg-swing-a" : ""}
        />
        {/* Sneakers */}
        <ellipse cx="101" cy="180" rx="9" ry="4.5" fill="#ffffff" />
        <ellipse cx="127" cy="180" rx="9" ry="4.5" fill="#f3f1ed" />

        {/* Cream blouse */}
        <path d="M97 78 C97 69, 130 69, 130 78 L131 120 L96 120 Z" fill="#f5ede4" />
        {/* Left arm holding his hand */}
        <path d="M98 83 Q90 95 86 106" stroke="#f5ede4" strokeWidth="8.5" strokeLinecap="round" />

        {/* Bouquet held in her right hand after he kneels! */}
        {hasBouquet && (
          <g transform="translate(124, 62)">
            <polygon points="4,22 20,22 15,38 9,38" fill="#d8c3a5" />
            <circle cx="5" cy="17" r="5.5" fill="#be2646" />
            <circle cx="12" cy="13" r="6.5" fill="#d43054" />
            <circle cx="19" cy="18" r="5.5" fill="#b82141" />
            <circle cx="10" cy="19" r="4.5" fill="#e04868" />
          </g>
        )}

        <g
          style={{
            transformOrigin: "113px 68px",
            transform: `translate(${headShiftX}px, ${headShiftY}px) rotate(${headRot}deg)`,
            transition: headTransition,
          }}
        >
          <circle cx="113" cy="56" r="12.5" fill="#c97489" />
          <path
            d="M99 58 C97 42, 130 42, 128 58 C131 74, 131 94, 124 108 C117 112, 108 112, 102 108 C95 94, 96 74, 99 58 Z"
            fill="#c97489"
          />
          <path
            d="M105 62 Q103 82 106 102 M114 58 Q112 84 114 106 M122 62 Q125 82 121 102"
            stroke="#a8566b"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {lookAt === "left" && <ellipse cx="100" cy="60" rx="2.8" ry="3.8" fill="#f0d0bc" />}
          {lookAt === "right" && <ellipse cx="126" cy="60" rx="2.8" ry="3.8" fill="#f0d0bc" />}
          <circle cx="122" cy="54" r="3" fill="#f0d799" />
        </g>
      </g>

      {/* Holding hands glow */}
      <circle cx="86" cy="107" r="4" fill="#efd2be" />
    </svg>
  );
}

/** Tall man standing and waiting inside the cinema holding the red rose bouquet. */
export function SoloManWaiting({ className = "" }: { className?: string }) {
  return (
    <svg
      width="104"
      height="196"
      viewBox="0 0 104 196"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none overflow-visible drop-shadow-[0_12px_18px_rgba(0,0,0,0.5)] ${className}`}
      aria-hidden
    >
      <ellipse cx="52" cy="184" rx="28" ry="6.5" fill="rgba(0,0,0,0.42)" />
      <path d="M38 112 L35 176" stroke="#15131a" strokeWidth="17" strokeLinecap="round" />
      <path d="M60 112 L63 176" stroke="#1e1b24" strokeWidth="17" strokeLinecap="round" />
      <ellipse cx="36" cy="180" rx="10" ry="5" fill="#f7f5f2" />
      <ellipse cx="63" cy="180" rx="10" ry="5" fill="#ffffff" />
      <path d="M28 58 C28 46, 72 46, 72 58 L69 116 L31 116 Z" fill="#f8f6f2" />
      <path d="M50 58 L50 112" stroke="#e4ded6" strokeWidth="1.5" />
      <path d="M66 52 L34 108" stroke="#18151d" strokeWidth="4.8" />
      <rect x="25" y="96" width="15" height="22" rx="4" fill="#18151d" />
      <circle cx="50" cy="34" r="14.5" fill="#1b1820" />
      <path d="M36 36 C33 20, 67 18, 64 36" fill="#221e28" />
      <ellipse cx="50" cy="48" rx="6" ry="3.5" fill="#e8c7b2" />
      <path d="M69 64 Q80 82 78 96" stroke="#f8f6f2" strokeWidth="9.5" strokeLinecap="round" />
      <g transform="translate(66, 72)">
        <polygon points="4,22 20,22 15,38 9,38" fill="#d8c3a5" />
        <circle cx="5" cy="17" r="5.5" fill="#be2646" />
        <circle cx="12" cy="13" r="6.5" fill="#d43054" />
        <circle cx="19" cy="18" r="5.5" fill="#b82141" />
        <circle cx="10" cy="19" r="4.5" fill="#e04868" />
      </g>
    </svg>
  );
}

/** Short woman walking alone down the cinema aisle toward him. */
export function SoloWomanWalking({
  walking = true,
  className = "",
}: {
  walking?: boolean;
  className?: string;
}) {
  return (
    <svg
      width="86"
      height="196"
      viewBox="0 0 86 196"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none overflow-visible drop-shadow-[0_12px_18px_rgba(0,0,0,0.5)] ${
        walking ? "animate-couple-bob" : ""
      } ${className}`}
      aria-hidden
    >
      <ellipse cx="43" cy="184" rx="22" ry="5.5" fill="rgba(0,0,0,0.38)" />
      <path
        d="M34 118 L30 176"
        stroke="#4b5568"
        strokeWidth="15"
        strokeLinecap="round"
        style={{ transformOrigin: "34px 118px" }}
        className={walking ? "animate-leg-swing-b" : ""}
      />
      <path
        d="M52 118 L56 176"
        stroke="#59647a"
        strokeWidth="15"
        strokeLinecap="round"
        style={{ transformOrigin: "52px 118px" }}
        className={walking ? "animate-leg-swing-a" : ""}
      />
      <ellipse cx="31" cy="180" rx="9" ry="4.5" fill="#ffffff" />
      <ellipse cx="56" cy="180" rx="9" ry="4.5" fill="#f3f1ed" />
      <path d="M27 78 C27 69, 60 69, 60 78 L61 120 L26 120 Z" fill="#f5ede4" />
      <path d="M28 84 Q22 98 24 112" stroke="#f5ede4" strokeWidth="8" strokeLinecap="round" />
      <path d="M59 84 Q65 98 63 112" stroke="#f5ede4" strokeWidth="8" strokeLinecap="round" />
      <circle cx="43" cy="56" r="12.5" fill="#c97489" />
      <path
        d="M29 58 C27 42, 60 42, 58 58 C61 74, 61 94, 54 108 C47 112, 38 112, 32 108 C25 94, 26 74, 29 58 Z"
        fill="#c97489"
      />
      <path
        d="M35 62 Q33 82 36 102 M44 58 Q42 84 44 106 M52 62 Q55 82 51 102"
        stroke="#a8566b"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="52" cy="54" r="3" fill="#f0d799" />
    </svg>
  );
}
