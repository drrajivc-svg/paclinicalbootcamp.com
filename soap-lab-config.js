/* PA Clinical Bootcamp · SOAP Note Lab · settings
   mode 'demo' : everything stays in the visitor's own browser. No accounts, no server.
   mode 'live' : real accounts and saved work. Switch only after finishing SETUP.md. */
window.SOAPLAB = {
  mode: 'live',
  firebase: { apiKey: 'AIzaSyDm7KU_H2rG0mOMYl76WfUSjDkkJb6Dv-I', databaseURL: 'https://pa-bootcamp-live-default-rtdb.firebaseio.com' },
  server: ''   /* grading server address, for example https://soap-lab.YOURNAME.workers.dev */
};
(function () { var t; try { t = localStorage.getItem('soaplab-theme'); } catch (e) {} if (t !== 'dark' && t !== 'light') t = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = t; })();
