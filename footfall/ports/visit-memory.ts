// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
import type { AddressRecord, Window } from '../core/limit';

export interface Visit extends Window {
    visit: string;
}

export interface VisitMemory {
    /**
     * The visit of this address and user agent today; a new one only when `start`.
     * `null` when there is none, no more can be held, or the address has had its
     * share of new ones. Neither argument is kept.
     */
    find(address: string, userAgent: string, now: number, start: boolean): Visit | null;
    /** The browser's number for a view, hashed with today's secret, so that it cannot join two visits. */
    view(visit: Visit, view: string, now: number): string;
    /** The limits of this address today. `null` when no more addresses can be held. */
    address(address: string, now: number): AddressRecord | null;
}
