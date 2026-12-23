// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
/** A key/value store in the browser. No method throws. */
export interface Storage {
    works(): boolean;
    get(key: string): string | null;
    set(key: string, value: string): void;
}
