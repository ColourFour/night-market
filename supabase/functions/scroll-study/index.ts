import {handler} from './service.js';
import {round,score} from '../../../docs/study/quiz.js';

Deno.serve(handler({env:(key:string)=>Deno.env.get(key),request:fetch,round,score}));
