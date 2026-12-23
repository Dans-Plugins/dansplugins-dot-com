import React, { useEffect, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { Footfall, PrivacyChoices } from '../footfall/client';

let asked: Promise<boolean> | null = null;

// Asked once per page load. Anything but a clear yes counts as off.
function recordingOn(): Promise<boolean> {
    if (!asked) {
        asked = Promise.resolve()
            .then(() => fetch('/api/footfall-on'))
            .then((response) => response.json())
            .then((body) => body.on === true)
            .catch(() => false);
    }
    return asked;
}

/** The colours of the site's own light or dark mode, which may differ from the system's. */
function useDark(): boolean {
    return useTheme().palette.mode === 'dark';
}

function useRecordingOn(): boolean {
    const [on, setOn] = useState(false);
    useEffect(() => {
        let live = true;
        void recordingOn().then((value) => {
            if (live) setOn(value);
        });
        return () => {
            live = false;
        };
    }, []);
    return on;
}

/** The recorder, only on a server that keeps records. */
export function SiteFootfall(props: React.ComponentProps<typeof Footfall>) {
    const dark = useDark();
    return useRecordingOn() ? <Footfall dark={dark} {...props}/> : null;
}

/** The privacy page's control, under the same condition. */
export function SitePrivacyChoices() {
    const dark = useDark();
    return useRecordingOn() ? <PrivacyChoices dark={dark}/> : null;
}
