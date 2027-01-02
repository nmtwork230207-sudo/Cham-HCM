import {cloudRequest} from '../server/public-cloud.mjs';
export const GET=req=>cloudRequest(req,'published');
