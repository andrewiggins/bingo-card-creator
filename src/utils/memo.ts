import { createElement } from "preact";
import type { Component, FunctionComponent, Ref } from "preact";

function shallowDiffers(a: Record<string, any>, b: Record<string, any>) {
	for (let i in a) if (i !== "__source" && !(i in b)) return true;
	for (let i in b) if (i !== "__source" && a[i] !== b[i]) return true;
	return false;
}

/**
 * Memoize a component, so that it only updates when the props actually have
 * changed. This was previously known as `React.pure`.
 * @param c functional component
 * @param comparer Custom equality function
 */
export function memo<T extends object>(
	c: FunctionComponent<T>,
	comparer?: (prev: T, next: T) => boolean,
): FunctionComponent<T> {
	function shouldUpdate(this: Component<any>, nextProps: any): boolean {
		const ref: Ref<any> | undefined = this.props.ref;
		const updateRef = ref == nextProps.ref;
		if (!updateRef && ref) {
			typeof ref === "function" ? ref(null) : (ref.current = null);
		}

		if (!comparer) {
			return shallowDiffers(this.props, nextProps);
		}

		return !comparer(this.props, nextProps) || !updateRef;
	}

	function Memoed(this: Component<any>, props: T) {
		this.shouldComponentUpdate = shouldUpdate;
		return createElement(c, props);
	}
	Memoed.displayName = "Memo(" + (c.displayName || c.name) + ")";
	Memoed.prototype.isReactComponent = true;
	// Memoed._forwarded = true; // TODO: add if needed
	return Memoed as FunctionComponent<T>;
}
