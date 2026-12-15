'use strict';
const navItems=document.querySelectorAll('.sidebar .nav-item');
const menu=document.getElementById('menu-toggle'),nav=document.getElementById('workspace-nav'),theme=document.getElementById('theme-toggle');
function menuOpen(open){nav.dataset.open=String(open);menu.setAttribute('aria-expanded',String(open));}
menu.addEventListener('click',()=>menuOpen(menu.getAttribute('aria-expanded')!=='true'));
navItems.forEach(item=>item.addEventListener('click',()=>{navItems.forEach(n=>n.classList.remove('active'));item.classList.add('active');if(item.id!=='nav-history')menuOpen(false);}));
document.getElementById('nav-history').addEventListener('click',()=>document.getElementById('show-history').click());
function applyTheme(dark){document.documentElement.dataset.theme=dark?'dark':'light';theme.textContent=dark?'Light mode':'Dark mode';theme.setAttribute('aria-pressed',String(dark));if(typeof draw==='function')draw();}
let savedTheme;try{savedTheme=localStorage.getItem('asi-ui-theme');}catch{}applyTheme(savedTheme==='dark'||(!savedTheme&&matchMedia('(prefers-color-scheme: dark)').matches));
theme.addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';applyTheme(dark);try{localStorage.setItem('asi-ui-theme',dark?'dark':'light');}catch{}});
