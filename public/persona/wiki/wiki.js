
(function(){var q=document.getElementById('q'),hits=document.getElementById('hits'),idx=null;
if(!q)return;
function load(cb){if(idx){cb();return}fetch('search.json').then(function(r){return r.json()}).then(function(d){idx=d;cb()})}
q.addEventListener('input',function(){var v=q.value.trim().toLowerCase();hits.innerHTML='';if(v.length<2)return;
load(function(){var terms=v.split(/\s+/),scored=[];
for(var i=0;i<idx.length;i++){var p=idx[i],s=0,t=p.title.toLowerCase(),b=p.text;
for(var j=0;j<terms.length;j++){var w=terms[j];if(t.indexOf(w)>=0)s+=10;if(p.slug.indexOf(w)>=0)s+=6;if(p.summary.toLowerCase().indexOf(w)>=0)s+=4;var c=b.split(w).length-1;s+=Math.min(c,20)*0.5;if(t.indexOf(w)<0&&p.slug.indexOf(w)<0&&p.summary.toLowerCase().indexOf(w)<0&&c===0){s=-1;break}}
if(s>0)scored.push([s,p])}
scored.sort(function(a,b){return b[0]-a[0]});
scored.slice(0,25).forEach(function(x){var p=x[1],li=document.createElement('li');li.innerHTML='<a href="'+p.slug+'.html">'+p.title+'</a><small>'+p.section+' - '+p.summary.replace(/</g,'&lt;')+'</small>';hits.appendChild(li)})})});
})();
