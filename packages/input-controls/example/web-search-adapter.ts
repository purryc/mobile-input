/// <reference types="vite/client" />
import type {WebSearchAdapter} from '../src/web-search-widget';

// Only the local preview owns a transport. Public builds never contact the user's machine.
export const localBrowser: WebSearchAdapter | undefined = import.meta.env.DEV ? {
  async search(query,{language,signal,frame,progress}) {
    const response=await fetch('/__web-search/search',{
      method:'POST', signal, credentials:'omit', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({query,language}),
    });
    if(!response.ok || !response.body) throw new Error('Search unavailable');
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer='';
    try {
      while(true){
        const {value,done}=await reader.read();
        if(done) throw new Error('Incomplete results');
        buffer+=value;
        const lines=buffer.split('\n');
        buffer=lines.pop()!;
        for(const line of lines){
          const event=JSON.parse(line);
          if(event.frame) frame(event.frame);
          if(event.step) progress?.(event.step);
          if('result' in event) return event.result;
          if(event.error) throw new Error('Search unavailable');
        }
      }
    } finally {void reader.cancel().catch(()=>{});}
  },
} : undefined;
