// El meu perfil (secció «El meu perfil», sections/perfil.js): la base de dades personal de Pablo, doc `ajust:perfil`
// {nom, nomComplet, naixement, ciutat, email, tel, web, ig, vimeo, imdb, letterboxd, linkedin, altres, formacio,
//  bio:{es, en, ca}, foto:[arxiu], cv:[arxiu]}.
// La biofilmografia d'aquí és la que surt al Presskit de tots els projectes on és director (presskit.js); si en un projecte
// se'n canvia el text, aquell projecte guarda la seva (p.pk.bio) i la resta continuen seguint el perfil.
window.PERFIL = (() => {
  const ID = "ajust:perfil";
  // el primer cop, amb el que ja se sap (es desa quan es toca res)
  const get = async () => (await H.col("ajust")).find(x => x.id === ID) || { id: ID, nom: "Pablo Anarte", naixement: "Terrassa, 1998", ciutat: "Barcelona", email: "pablo.anarte.film@gmail.com", web: "https://pabloanarte.com" };
  const nom = async () => { const p = await get(); return p.nom || p.nomComplet || "Pablo Anarte" };
  return { ID, get, nom };
})();
