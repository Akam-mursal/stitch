'use strict';
const navItems=document.querySelectorAll('.sidebar .nav-item');
navItems.forEach(item=>item.addEventListener('click',()=>{navItems.forEach(n=>n.classList.remove('active'));item.classList.add('active');}));
document.getElementById('nav-history').addEventListener('click',()=>document.getElementById('show-history').click());
