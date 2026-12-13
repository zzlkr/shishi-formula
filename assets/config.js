window.MathJax={
 loader:{
   load:['input/asciimath','[tex]/boldsymbol'],
   source:{'input/asciimath':location.origin+'/asciimath.js','[tex]/boldsymbol':location.origin+'/boldsymbol.js'}
 },
 startup:{typeset:false},
 options:{enableMenu:false},
 tex:{
   packages:['base','ams','newcommand','configmacros','boldsymbol'],
   macros:{bm:['\\boldsymbol{#1}',1]},
   maxBuffer:32*1024,maxMacros:1500,formatError:(_j,e)=>{throw Error(e.message)}
 },
 svg:{fontCache:'none'}
};
