declare const DUTY_CLIENT: {url:string; key:string; room:string; bot:string; version:string};
declare const DEMO: boolean;
interface Window {
  Telegram?: any;
  installEvent?: any;
}
interface Window { DutyNative?:any; DutyUpdates?:{check:()=>void}; }
interface Window { readDutyFile?: (file: File, ocr: Function, signal: AbortSignal) => Promise<string> }
