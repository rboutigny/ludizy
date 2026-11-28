<?php /** Messages d'erreur : textes fixes rédigés côté serveur (aucune saisie de l'utilisateur), d'où l'absence d'échappement. */ ?>
<?php if (!empty($errors['form'])): ?><div class="alert alert-error" role="alert"><?= $errors['form'] ?></div><?php endif; ?>
