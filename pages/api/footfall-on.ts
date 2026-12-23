import type { NextApiRequest, NextApiResponse } from 'next';

// Whether this server keeps visit records. The browser side is mounted only
// when it does (components/SiteFootfall.tsx), so with FOOTFALL_DIR unset no
// question is asked and nothing is sent.
export default function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ on: Boolean(process.env.FOOTFALL_DIR) });
}
