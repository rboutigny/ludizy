<article class="container page prose">
  <h1>Jeu équitable : une distribution vérifiable</h1>
  <p class="lead">Sur Ludizy, personne ne peut choisir ni modifier les cartes, pas même nous. Voici comment nous le prouvons, et comment vous pouvez le vérifier.</p>
  <ol class="steps">
    <li><strong>Avant la donne</strong>, le serveur tire au hasard un nombre secret, la « graine », et affiche son <em>empreinte</em> (un code de 64 caractères). L'empreinte engage le serveur : on ne peut pas retrouver la graine à partir d'elle, mais on ne peut pas non plus changer de graine sans changer d'empreinte.</li>
    <li><strong>Le paquet est mélangé</strong> à partir de cette graine, selon une méthode publique et sans biais.</li>
    <li><strong>Après la donne</strong>, quand toutes les cartes sont jouées, la graine est révélée. Chacun peut alors recalculer l'empreinte et l'ordre exact des cartes.</li>
  </ol>
  <p>Si l'empreinte calculée correspond à celle affichée avant la donne, les cartes n'ont pas été modifiées en cours de partie. Les abonnés Premium n'ont aucun avantage de distribution et les robots ne voient jamais les cartes cachées.</p>
  <p class="muted">Cette preuve garantit que la donne n'a pas été modifiée après l'engagement. Un audit du générateur et la participation des joueurs au hasard sont prévus.</p>

  <h2 id="verifier">Vérifier une donne</h2>
  <p>Pendant une partie, le bouton « Vérifier » sous chaque donne terminée remplit ce formulaire automatiquement.</p>
  <form id="verifForm" class="form card-form" novalidate>
    <label>Graine révélée<input name="graine" required autocomplete="off" spellcheck="false" placeholder="64 caractères"></label>
    <label>Contexte de la donne<input name="contexte" required autocomplete="off" spellcheck="false" placeholder="ludizy|…|partie-1|donne-1"></label>
    <label>Empreinte publiée avant la donne<input name="empreinte" required autocomplete="off" spellcheck="false" placeholder="64 caractères"></label>
    <button class="btn btn-orange" type="submit">Vérifier</button>
  </form>
  <div id="verifResult" class="verif-result" aria-live="polite"></div>
  <details>
    <summary>Détails techniques (protocole ludizy-shuffle-v1)</summary>
    <p>Empreinte = SHA-256(« ludizy-shuffle-v1| » + contexte + « | » + graine en hexadécimal). Mélange de Fisher-Yates sur le paquet de référence (♠, ♥, ♣, ♦ ; du 7 à l'As), tirages par HMAC-SHA256(graine, contexte + « | » + compteur) en entiers de 32 bits, avec rejet pour éliminer tout biais. Le calcul ci-dessus s'effectue entièrement dans votre navigateur.</p>
  </details>
</article>
<script src="<?= asset('js/verificateur.js') ?>"></script>
