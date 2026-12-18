# de api calls dat kunnen gedaan worden

- GET /api/builds?search=<term>&page=1&pageSize=10: builds met minstens één component en de eigenaar; optionele `search` zoekt op buildnaam. `page` start bij 1, `pageSize` is standaard 10 en maximaal 100. Response: `{ items: [...], page, pageSize, total, totalPages }`.
- GET /api/builds/:buildId : een build met minstens één component en de gebruiker die de build toegevoegd heeft
- POST /api/builds: build toevoegen met minstens één component en minstens één categorie (`category_ids`)
- PUT /api/builds/:buildId : build aanpassen
- DELETE /api/builds/:buildId : build verwijderen
- GET /api/builds/:buildId/components : alle components van een build ophalen
- POST /api/builds/:buildId/components/:componentId : een component toevoegen aan een build
- PUT /api/builds/:buildId/components/:componentId : een component van een build aanpassen
- DELETE /api/builds/:buildId/components/:componentId : een component van een build verwijderen
- GET /api/components?search=<term>&page=1&pageSize=10 : components opvragen; optionele `search` zoekt op naam, fabrikant en form factor. `page` start bij 1, `pageSize` is standaard 10 en maximaal 100. Response: `{ items: [...], page, pageSize, total, totalPages }`.
- GET /api/components/:componentId : een component opvragen
- POST /api/components: een component toevoegen
- GET /api/categories?search=<term>&page=1&pageSize=10 : categorieën opvragen; `search` is optioneel en zoekt op categorienaam. `page` start bij 1, `pageSize` is standaard 10 en maximaal 100. Response: `{ items: [...], page, pageSize, total, totalPages }` (elke categorie bevat haar componenten).
- POST /api/categories: een categorie toevoegen
- GET /api/categories/:categoriesId/components : alle componenten uit dezelfde categorie opvragen
- GET /api/builds/:buildId/categories : builds ophalen die minstens één categorie delen met de opgegeven build.
- POST /api/users: een gebruiker toevoegen
- GET /api/users/me/builds: user's builds opvragen (nog niet geïmplementeerd; vereist authenticatie)
