// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
export interface Random {
    /** `bytes` random bytes as hex; empty when there is no good source. */
    hex(bytes: number): string;
}
