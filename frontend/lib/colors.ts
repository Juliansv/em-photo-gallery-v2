const HUE_START_TURN = 0.64;
const HUE_RANGE_TURN = 1.0;

/**
 * Reproduces the hue the scroll-linked CSS animation produces when a given
 * collection section is snapped into view. The home page stacks 1 hero section
 * plus `total` full-viewport collection sections; the CSS animates `--hue` from
 * 0.64turn to 1.64turn across the whole scroll. When collection `index` is
 * snapped, scroll progress is `(index + 1) / total`.
 */
export function getCollectionHueDeg(index: number, total: number): number {
	const safeTotal = total > 0 ? total : 1;
	const progress = (index + 1) / safeTotal;
	const hueTurn = HUE_START_TURN + progress * HUE_RANGE_TURN;
	return hueTurn * 360;
}

export function getCollectionColors(
	index: number,
	total: number
): { backgroundColor: string; titleColor: string } {
	const hue = getCollectionHueDeg(index, total);
	return {
		backgroundColor: `oklch(40% 50% ${hue}deg)`,
		titleColor: `oklch(98% 40% ${hue}deg)`,
	};
}
