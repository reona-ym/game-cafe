import { DrinkId, OptionId, SideId } from '../data/menu';

interface IconProps {
  className?: string;
}

/**
 * Tiny crisp pixel-art SVG icons (zero network/image download cost).
 */
export function PixelCafeLogo({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Steam */}
      <rect x="5" y="1" width="1" height="2" fill="#F8EBD0" />
      <rect x="6" y="3" width="1" height="1" fill="#F8EBD0" />
      <rect x="9" y="1" width="1" height="2" fill="#F8EBD0" />
      <rect x="8" y="3" width="1" height="1" fill="#F8EBD0" />
      {/* Cup outline */}
      <rect x="3" y="5" width="9" height="1" fill="#3B2416" />
      <rect x="2" y="6" width="1" height="5" fill="#3B2416" />
      <rect x="12" y="6" width="1" height="5" fill="#3B2416" />
      <rect x="3" y="11" width="9" height="1" fill="#3B2416" />
      {/* Handle */}
      <rect x="13" y="7" width="1" height="1" fill="#3B2416" />
      <rect x="14" y="7" width="1" height="3" fill="#3B2416" />
      <rect x="13" y="10" width="1" height="1" fill="#3B2416" />
      {/* Cup fill */}
      <rect x="3" y="6" width="9" height="5" fill="#FAF3E3" />
      {/* Coffee surface */}
      <rect x="3" y="6" width="9" height="2" fill="#6B3A20" />
      <rect x="4" y="6" width="4" height="1" fill="#8C5332" />
      {/* Saucer */}
      <rect x="1" y="12" width="13" height="1" fill="#E8D7B9" />
      <rect x="2" y="13" width="11" height="1" fill="#3B2416" />
      <rect x="0" y="12" width="1" height="1" fill="#3B2416" />
      <rect x="14" y="12" width="1" height="1" fill="#3B2416" />
    </svg>
  );
}

export function PixelDrinkIcon({
  drinkId,
  className = 'w-5 h-5',
}: { drinkId: DrinkId } & IconProps) {
  const liquidColor =
    drinkId === 'blend'
      ? '#4A2816'
      : drinkId === 'latte'
        ? '#B88454'
        : drinkId === 'earlgrey'
          ? '#A85224'
          : '#C99B6B';
  const topHighlight =
    drinkId === 'blend'
      ? '#6E3F22'
      : drinkId === 'latte'
        ? '#F6E8D0'
        : drinkId === 'earlgrey'
          ? '#CF7238'
          : '#EFE0C4';
  const cupBody =
    drinkId === 'earlgrey' || drinkId === 'milktea' ? '#F5E9D3' : '#FAF5EB';
  const cupBand =
    drinkId === 'blend'
      ? '#8C3B2B'
      : drinkId === 'latte'
        ? '#6A8B5E'
        : drinkId === 'earlgrey'
          ? '#3E6B89'
          : '#B87A4B';

  return (
    <svg
      viewBox="0 0 14 14"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Steam */}
      <rect x="4" y="1" width="1" height="2" fill="#EBDAC0" />
      <rect x="8" y="0" width="1" height="2" fill="#EBDAC0" />
      {/* Rim */}
      <rect x="2" y="4" width="8" height="1" fill="#3B2416" />
      {/* Cup sides */}
      <rect x="1" y="5" width="1" height="5" fill="#3B2416" />
      <rect x="10" y="5" width="1" height="5" fill="#3B2416" />
      <rect x="2" y="10" width="8" height="1" fill="#3B2416" />
      {/* Handle */}
      <rect x="11" y="6" width="2" height="1" fill="#3B2416" />
      <rect x="12" y="7" width="1" height="2" fill="#3B2416" />
      <rect x="11" y="9" width="2" height="1" fill="#3B2416" />
      {/* Liquid & body */}
      <rect x="2" y="5" width="8" height="2" fill={liquidColor} />
      <rect x="3" y="5" width="4" height="1" fill={topHighlight} />
      <rect x="2" y="7" width="8" height="3" fill={cupBody} />
      <rect x="2" y="8" width="8" height="1" fill={cupBand} />
      {/* Saucer */}
      <rect x="1" y="11" width="10" height="1" fill="#D8C29E" />
      <rect x="2" y="12" width="8" height="1" fill="#3B2416" />
    </svg>
  );
}

export function PixelOptionIcon({
  optionId,
  className = 'w-4 h-4',
}: { optionId: OptionId } & IconProps) {
  if (optionId === 'sugar') {
    return (
      <svg viewBox="0 0 12 12" className={className} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="4" width="6" height="5" fill="#3B2416" />
        <rect x="4" y="5" width="4" height="3" fill="#FFFDF8" />
        <rect x="4" y="5" width="2" height="1" fill="#EFE4CC" />
        <rect x="6" y="2" width="4" height="4" fill="#3B2416" />
        <rect x="7" y="3" width="2" height="2" fill="#FFFDF8" />
      </svg>
    );
  }
  if (optionId === 'milk') {
    return (
      <svg viewBox="0 0 12 12" className={className} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="4" y="1" width="4" height="1" fill="#3B2416" />
        <rect x="3" y="2" width="1" height="2" fill="#3B2416" />
        <rect x="8" y="2" width="1" height="2" fill="#3B2416" />
        <rect x="2" y="4" width="8" height="6" fill="#3B2416" />
        <rect x="4" y="2" width="4" height="2" fill="#FFFDF8" />
        <rect x="3" y="5" width="6" height="4" fill="#FFFDF8" />
        <rect x="3" y="7" width="6" height="2" fill="#D4ECF4" />
        <rect x="3" y="10" width="6" height="1" fill="#3B2416" />
      </svg>
    );
  }
  // honey
  return (
    <svg viewBox="0 0 12 12" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="1" width="4" height="2" fill="#3B2416" />
      <rect x="4" y="2" width="4" height="1" fill="#8C5332" />
      <rect x="2" y="3" width="8" height="7" fill="#3B2416" />
      <rect x="3" y="4" width="6" height="5" fill="#E8A224" />
      <rect x="3" y="4" width="2" height="3" fill="#FAD06A" />
      <rect x="3" y="10" width="6" height="1" fill="#3B2416" />
    </svg>
  );
}

export function PixelSideIcon({
  sideId,
  className = 'w-5 h-5',
}: { sideId: SideId } & IconProps) {
  if (sideId === 'sandwich') {
    return (
      <svg viewBox="0 0 14 14" className={className} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="9" width="12" height="2" fill="#3B2416" />
        <rect x="2" y="9" width="10" height="1" fill="#E8D2A6" />
        <rect x="2" y="7" width="10" height="2" fill="#3B2416" />
        <rect x="2" y="8" width="10" height="1" fill="#639A51" />
        <rect x="3" y="7" width="8" height="1" fill="#D14E38" />
        <rect x="3" y="5" width="8" height="2" fill="#F6D58E" />
        <rect x="4" y="3" width="6" height="2" fill="#F3DEB4" />
        <rect x="4" y="2" width="6" height="1" fill="#3B2416" />
        <rect x="3" y="3" width="1" height="2" fill="#3B2416" />
        <rect x="10" y="3" width="1" height="2" fill="#3B2416" />
        <rect x="2" y="5" width="1" height="2" fill="#3B2416" />
        <rect x="11" y="5" width="1" height="2" fill="#3B2416" />
      </svg>
    );
  }
  if (sideId === 'toast') {
    return (
      <svg viewBox="0 0 14 14" className={className} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="2" y="2" width="10" height="2" fill="#8C5328" />
        <rect x="1" y="4" width="12" height="8" fill="#8C5328" />
        <rect x="3" y="3" width="8" height="2" fill="#E3B368" />
        <rect x="2" y="5" width="10" height="6" fill="#F3CE85" />
        <rect x="5" y="6" width="4" height="3" fill="#FFF3B8" />
        <rect x="6" y="7" width="2" height="1" fill="#F2CB49" />
      </svg>
    );
  }
  // cheesecake
  return (
    <svg viewBox="0 0 14 14" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="10" width="12" height="2" fill="#D8C29E" />
      <rect x="2" y="12" width="10" height="1" fill="#3B2416" />
      <rect x="2" y="9" width="10" height="1" fill="#B57A3D" />
      <rect x="2" y="6" width="10" height="3" fill="#F8E7A2" />
      <rect x="4" y="4" width="8" height="2" fill="#C97C2A" />
      <rect x="6" y="3" width="4" height="1" fill="#B3611F" />
      <rect x="3" y="6" width="1" height="2" fill="#FFF8D6" />
      <rect x="1" y="9" width="1" height="1" fill="#3B2416" />
      <rect x="12" y="5" width="1" height="5" fill="#3B2416" />
    </svg>
  );
}

export function PixelCustomerIcon({
  partySize,
  serviceType,
  urgent = false,
  className = 'w-6 h-6',
}: {
  partySize: number;
  serviceType: 'dine_in' | 'takeout';
  urgent?: boolean;
} & IconProps) {
  const shirt = urgent
    ? '#C94432'
    : serviceType === 'takeout'
      ? '#D97B2A'
      : '#3F7D58';
  const hair = partySize % 2 === 0 ? '#3E2618' : '#6A3F25';

  return (
    <svg viewBox="0 0 12 12" className={className} shapeRendering="crispEdges" aria-hidden="true">
      {/* Hair */}
      <rect x="3" y="1" width="6" height="3" fill={hair} />
      <rect x="2" y="2" width="1" height="3" fill={hair} />
      <rect x="9" y="2" width="1" height="3" fill={hair} />
      {/* Face */}
      <rect x="3" y="3" width="6" height="4" fill="#F6D5B0" />
      {/* Eyes */}
      <rect x="4" y="5" width="1" height="1" fill="#2B1B12" />
      <rect x="7" y="5" width="1" height="1" fill="#2B1B12" />
      {/* Cheeks or sweat drop */}
      {urgent ? (
        <rect x="9" y="3" width="1" height="2" fill="#4BA3C7" />
      ) : (
        <>
          <rect x="3" y="6" width="1" height="1" fill="#E9A395" />
          <rect x="8" y="6" width="1" height="1" fill="#E9A395" />
        </>
      )}
      {/* Body */}
      <rect x="2" y="8" width="8" height="3" fill={shirt} />
      <rect x="5" y="8" width="2" height="1" fill="#FAF3E3" />
    </svg>
  );
}

export function PixelTakeoutBag({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 12 12" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="4" y="1" width="4" height="2" fill="#6E3F22" />
      <rect x="5" y="2" width="2" height="1" fill="#FAF3E3" />
      <rect x="2" y="3" width="8" height="8" fill="#3B2416" />
      <rect x="3" y="4" width="6" height="6" fill="#D59A5B" />
      <rect x="3" y="4" width="6" height="1" fill="#E8B87E" />
      <rect x="5" y="6" width="2" height="2" fill="#6E3F22" />
    </svg>
  );
}
