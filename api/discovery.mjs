import {serve} from '../server/remote.mjs';
export const GET=request=>serve(request,'metadata');
