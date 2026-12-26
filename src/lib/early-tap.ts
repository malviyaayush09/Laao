/**
 * Runs before anything else on the page. On a slow connection a button is visible before its JavaScript has arrived, and a
 * tap on it does nothing (or, inside a form, reloads the page). This holds such a tap and repeats it once React owns the button.
 * React marks the elements it owns with a "__reactFiber$…" key. If that ever changes, the script gives up after 15 seconds
 * and stays out of the way.
 */
export const EARLY_TAP_SCRIPT = `(function(){
var off=false,held=null;
function live(b){for(var k in b)if(k.indexOf("__reactFiber$")===0)return true;return false}
window.addEventListener("click",function(e){
if(off||!e.target||!e.target.closest)return;
var b=e.target.closest("button");
if(!b||live(b))return;
e.preventDefault();e.stopImmediatePropagation();
var first=!held;held=b;
if(!first)return;
var t0=Date.now();
(function wait(){
var h=held;
if(!h.isConnected){held=null;return}
if(live(h)){setTimeout(function(){held=null;if(h.isConnected)h.click()},80);return}
if(Date.now()-t0>15000){off=true;held=null;h.click();return}
setTimeout(wait,50)})();
},true)})()`;
