// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// The daily visit id of docs/privacy.md: a keyed hash of address and user agent
// looks up a random id. Key and lookup live in memory only and are thrown away
// at midnight UTC and on restart.
import { createHmac, randomBytes } from 'crypto';
import { dayOf } from '../core/days';
import { ADDRESS_VISITS_PER_DAY, type AddressRecord } from '../core/limit';
import { addressGroup } from '../core/request';
import type { Visit, VisitMemory } from '../ports/visit-memory';

export const MAX_VISITS = 50000;
export const MAX_ADDRESSES = 50000;

interface Held {
    day: string;
    secret: Buffer;
    visits: Map<string, Visit>;
    addresses: Map<string, AddressRecord>;
}

// Next.js can load a module more than once in a process; the memory must not be.
const KEY = Symbol.for('footfall.visits');
const holder = globalThis as unknown as Record<symbol, Held | undefined>;

function forgetAtMidnight(day: string, now: number): void {
    const timer = setTimeout(() => {
        const held = holder[KEY];
        if (held && held.day === day) holder[KEY] = undefined;
    }, 86400000 - (now % 86400000));
    if (typeof timer === 'object' && typeof timer.unref === 'function') timer.unref();
}

export function memoryVisits(maxVisits: number = MAX_VISITS, maxAddresses: number = MAX_ADDRESSES): VisitMemory {
    function today(now: number): Held {
        const day = dayOf(now);
        let held = holder[KEY];
        if (!held || held.day !== day) {
            held = holder[KEY] = { day, secret: randomBytes(32), visits: new Map(), addresses: new Map() };
            forgetAtMidnight(day, now);
        }
        return held;
    }

    function hashed(held: Held, text: string): string {
        return createHmac('sha256', held.secret).update(text).digest('base64');
    }

    function record(held: Held, address: string): AddressRecord | null {
        const key = hashed(held, addressGroup(address));
        let found = held.addresses.get(key);
        if (!found) {
            if (held.addresses.size >= maxAddresses) return null;
            found = { newVisits: 0, events: { windowStart: 0, count: 0 }, day: { windowStart: 0, count: 0 }, forgets: { windowStart: 0, count: 0 } };
            held.addresses.set(key, found);
        }
        return found;
    }

    return {
        find(address, userAgent, now, start) {
            const held = today(now);
            const key = hashed(held, address + '\0' + userAgent);
            let visit = held.visits.get(key);
            if (!visit) {
                if (!start) return null;
                const from = record(held, address);
                if (held.visits.size >= maxVisits || !from || from.newVisits >= ADDRESS_VISITS_PER_DAY) return null;
                from.newVisits++;
                visit = { visit: randomBytes(8).toString('hex'), windowStart: now, count: 0 };
                held.visits.set(key, visit);
            }
            return visit;
        },
        view(visit, view, now) {
            return createHmac('sha256', today(now).secret).update('view\0' + visit.visit + '\0' + view).digest('hex').slice(0, 8);
        },
        address(address, now) {
            return record(today(now), address);
        },
    };
}
