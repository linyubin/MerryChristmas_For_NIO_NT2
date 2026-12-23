// Source is site/; root distributable never hand-edited.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const file=n=>readFile(new URL('../'+n,import.meta.url),'utf8');
const [html,css,heart,app]=await Promise.all(['site/index.html','site/style.css','site/heart.js','site/app.js'].map(file));
function inject(src,needle,value){assert.equal(src.split(needle).length,2,'missing or duplicate: '+needle);return src.replace(needle,()=>value)}
for(const [name,src,tag] of [['CSS',css,'style'],['heart',heart,'script'],['app',app,'script']])assert.ok(!new RegExp('</'+tag,'i').test(src),name+' contains closing inline tag');
let root=inject(html,'<link href="style.css" rel="stylesheet"/>','<style>'+css.trimEnd()+'</style>');
root=inject(root,'<script src="heart.js"></script>','<script>'+heart+'</script>');
root=inject(root,'<script src="app.js"></script>','<script>'+app+'</script>');
root=inject(root,'data-audio-root="../audio/w5c-r3/"','data-audio-root="audio/w5c-r3/"');
const out=new URL('../index.html',import.meta.url);
if(process.argv.includes('--check'))assert.equal(await readFile(out,'utf8'),root,'standalone is stale');
else await writeFile(out,root);
console.log('PASS: standalone '+(process.argv.includes('--check')?'matches':'rebuilt from')+' canonical sources');
