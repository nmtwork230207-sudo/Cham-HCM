import {cloudRequest} from '../server/public-cloud.mjs';
export const POST=req=>cloudRequest(req,'submissions');
