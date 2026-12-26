# Five watches, one day

A sample page in which watches share one day: the hands show your own time, scrolling runs through 24 hours, and the minute hand wipes the next watch in. Each watch can be turned by hand, looked at through a loupe and taken out of a box.

Plain HTML, CSS and JavaScript, no build step. To open it on your computer you need Node: `node alat/server.mjs`, then http://127.0.0.1:4174

- The watches are 3D models rendered in Blender from every side (`situs/putar.js`); a WebGL2 shader makes the angles in between from the motion of the pixels (`situs/alir.js`).
- Hands, dates and shadows are drawn by the page, so that they always tell the time (`situs/jam.js`).
- The typeface is Bahnschrift where Windows brings it, otherwise D-DIN by Datto (SIL Open Font License, `situs/aset/huruf/OFL-1.1.txt`).

Sample site by Bryan Jacquellino. Not affiliated with Patek Philippe, Rolex, Bvlgari, Seiko, Richard Mille or McLaren; their names and designs belong to them.
