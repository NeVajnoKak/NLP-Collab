const configuredAPI = process.env.NEXT_PUBLIC_CTI_API_URL?.trim();
if (!configuredAPI && process.env.NODE_ENV === 'production') {
  throw new Error('NEXT_PUBLIC_CTI_API_URL is required for production builds');
}
const apiURL = new URL(configuredAPI || 'http://localhost:8000');
if (!['http:', 'https:'].includes(apiURL.protocol) || apiURL.username || apiURL.password || apiURL.pathname !== '/' || apiURL.search || apiURL.hash) {
  throw new Error('NEXT_PUBLIC_CTI_API_URL must be an HTTP(S) origin without a path');
}
export const API = apiURL.origin;
export type Count={name:string;count:number};
export type Summary={total:number;mapped:number;countries:Count[];categories:Count[];industries:Count[];actors:Count[];timeline:Count[]};
export type Incident={id:string;source:string;date:string;title:string;description:string;countries:string[];actor:string;organization:string;industry:string;category:string;url:string};
export type Source={id:string;name:string;role:string;url:string;status:string;count:number;detail:string;updated:string};
export type Graph={nodes:{id:string;label:string;kind:string}[];edges:{from:string;to:string;relation:string}[];method:string};
export type News={title:string;url:string;date:string;publisherCountry:string;domain:string};
export type Attack={id:string;name:string;description:string;tactics:string[];url:string};
export type Metrics={status:string;task?:string;selectedModel?:string;sizes?:Record<string,number>;results?:{model:string;split:string;accuracy:number;precision:number;recall:number;f1:number;confusion:number[][];samples:number;task?:string;perLabel?:{label:string;precision:number;recall:number;f1:number;support:number}[]}[]};
export const emptySummary:Summary={total:0,mapped:0,countries:[],categories:[],industries:[],actors:[],timeline:[]};
export async function api<T>(path:string,signal?:AbortSignal):Promise<T>{const r=await fetch(API+path,{signal,cache:'no-store'});if(!r.ok)throw new Error(`API ${r.status}: ${path.split('?')[0]}`);return r.json() as Promise<T>}
export function fmt(n:number){return new Intl.NumberFormat('en-US').format(n)}
export function countryName(c:string){try{return new Intl.DisplayNames(['en'],{type:'region'}).of(c.length===2?c:'ZZ')||c}catch{return c}}

export type Analysis={relevance:{text:string;relevant:boolean}[]|null;entities:{text:string;label:string;start:number;end:number}[];techniques:{id:string;name:string;method:string}[];notes:string[]};
