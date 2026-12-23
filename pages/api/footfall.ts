import { createVisitsHandler } from '../../footfall/server';
import { footfallOptions } from '../../utils/footfall-options';
import { reportAction } from '../../utils/footfall-trace';

// The recorder reads the raw body itself.
export const config = { api: { bodyParser: false } };

export default createVisitsHandler({ ...footfallOptions, onAction: (action) => reportAction(action) });
