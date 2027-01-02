import {serve} from '../server/remote.mjs';
export const POST=request=>serve(request,'handle');
export const GET=POST;
export const DELETE=POST;
