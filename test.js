const {check}=require('./director.js'),a=require('assert');
const s=x=>x.split(' ').map(act=>({act,text:'running is illegal'}));
a.deepEqual(check(s('walk run police arrest jail crowd party')),[]);
a(check(s('run walk')).length);
a(check(s('run police arrest walk')).length);
a(check(s('walk jail')).length);
console.log('OK');
