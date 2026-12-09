-- Las canchas de ejemplo ya existen en algunas bases con nombres de colonias.
-- Este update las deja como dummy. Es idempotente: se puede correr otra vez.
-- 0005 y 0006 ya son el flujo de sesión, por eso el renombre va en 0007.
-- No vuelve a insertar 0003.

update courts set name = 'Pádel Dummy 1', venue = 'Dirección dummy, no real'
where id = 'a1111111-1111-4111-8111-111111111111';

update courts set name = 'Pádel Dummy 2', venue = 'Dirección dummy, no real'
where id = 'a2222222-2222-4222-8222-222222222222';

update courts set name = 'Pádel Dummy 3', venue = 'Dirección dummy, no real'
where id = 'a3333333-3333-4333-8333-333333333333';

update courts set name = 'Pádel Dummy 4', venue = 'Dirección dummy, no real'
where id = 'a4444444-4444-4444-8444-444444444444';

update courts set name = 'Pádel Dummy 5', venue = 'Dirección dummy, no real'
where id = 'a5555555-5555-4555-8555-555555555555';

update courts set name = 'Fútbol Dummy 1', venue = 'Dirección dummy, no real'
where id = 'a6666666-6666-4666-8666-666666666666';
