-- Generado con "npm run db:seed" a partir de src/spots/curated.ts. No editar a mano.
begin;
insert into public.spots (id, name, city, country, lat, lng, type, status, description, obstacles) values
  ('macba', 'MACBA', 'Barcelona', 'Spain', 41.38276, 2.16707, 'plaza', 'modified', 'The most famous street spot in the city: smooth ground, one long ledge and the Big 3 steps. Works on the museum extension have fenced off part of the square, so check what is open.', array['ledge', 'stairs']::text[]),
  ('universitat', 'Plaça de la Universitat', 'Barcelona', 'Spain', 41.38566, 2.16394, 'plaza', 'active', 'Three long granite ledges back to back on very smooth ground, a short push from MACBA. People sit on the ledges during the day, so go early.', array['ledge']::text[]),
  ('sants', 'Sants Station', 'Barcelona', 'Spain', 41.37993, 2.14166, 'plaza', 'modified', 'Closed for works. Skaters used this square for more than 40 years, until it was fenced off and their obstacles removed. The city has promised them space in the new square.', array[]::text[]),
  ('espanya-industrial', 'Parc de l''Espanya Industrial', 'Barcelona', 'Spain', 41.37775, 2.14092, 'street', 'active', 'Across the road from Sants Station: white ledges and a water gap around the big metal dragon slide.', array['ledge', 'gap']::text[]),
  ('paral-lel', 'Paral·lel (Tres Xemeneies)', 'Barcelona', 'Spain', 41.37433, 2.17211, 'plaza', 'active', 'Classic plaza under the three chimneys, with manual pads, ledges, stairs and graffiti walls. Remodelled over the years, still a regular meeting point.', array['ledge', 'stairs', 'manual-pad']::text[]),
  ('auditori', 'L''Auditori Bank', 'Barcelona', 'Spain', 41.39854, 2.18566, 'street', 'active', 'Bank and ledge next to the concert hall. The ledge has skate stoppers, which some people grind like a rail.', array['ledge', 'bank']::text[]),
  ('arc-de-triomf', 'Arc de Triomf', 'Barcelona', 'Spain', 41.39104, 2.18064, 'street', 'active', 'The wide promenade by the arch, popular for flatground and longboarding.', array[]::text[]),
  ('ciutadella', 'Ciutadella Skateplaza', 'Barcelona', 'Spain', 41.38531, 2.18653, 'plaza', 'active', 'Legal skate plaza beside Ciutadella Park, built like a street spot with flat ground and long black granite ledges.', array['ledge']::text[]),
  ('barceloneta-bank', 'Barceloneta Bank', 'Barcelona', 'Spain', 41.38082, 2.18587, 'street', 'active', 'Grindable ledges right outside the Museu d''Història de Catalunya, by the old port.', array['ledge', 'bank']::text[]),
  ('odissea', 'Plaça de l''Odissea Volcanoes', 'Barcelona', 'Spain', 41.37596, 2.183, 'street', 'active', 'Smooth brick volcanoes near the Aquarium, in the old port.', array['bank']::text[]),
  ('hotel-w', 'Hotel W (Hotel Vela)', 'Barcelona', 'Spain', 41.36757, 2.18967, 'street', 'active', 'Ledges and wave-like transitions by the sea, next to the sail-shaped hotel at the end of Barceloneta.', array['ledge']::text[]),
  ('barceloneta-seafront', 'Barceloneta Seafront', 'Barcelona', 'Spain', 41.37933, 2.19297, 'street', 'active', 'Smooth beachside promenade for cruising. Best at sunrise or sunset, when it is less crowded.', array[]::text[]),
  ('picnic-diy', 'Picnic DIY', 'Barcelona', 'Spain', 41.39485, 2.20375, 'diy', 'active', 'Built by skaters in an old paddling pool in Poblenou: ledges, manual pads, pole jams and tight quarter pipes that change over time.', array['ledge', 'manual-pad', 'ramp']::text[]),
  ('mar-bella', 'Mar Bella Skatepark', 'Barcelona', 'Spain', 41.39806, 2.21026, 'skatepark', 'active', 'Nearly 3,000 m² on the beachfront, with a street area, a snake run and bowls of different depths. It gets busy, and sand can make it slippery.', array['ledge', 'rail', 'bowl']::text[]),
  ('forum-skatepark', 'Fòrum Skatepark', 'Barcelona', 'Spain', 41.40745, 2.22051, 'skatepark', 'active', 'Concrete park by the sea, with an open bowl, a bank with a ledge, and rails.', array['ledge', 'rail', 'bank', 'bowl']::text[]),
  ('forum-plaza', 'Fòrum Plaza', 'Barcelona', 'Spain', 41.41092, 2.22203, 'plaza', 'active', 'Huge open plaza with white ledges, stairs and a ledge to wallride. It hosts big festivals, so check that it is open.', array['ledge', 'stairs']::text[]),
  ('forum-waves', 'Port Fòrum Waves', 'Sant Adrià de Besòs', 'Spain', 41.41231, 2.23014, 'street', 'active', 'Undulating waves of paving by the marina, best with soft wheels.', array[]::text[]),
  ('les-corts', 'Àurea Cuadrado (Les Corts)', 'Barcelona', 'Spain', 41.37721, 2.10921, 'skatepark', 'active', 'Street-style park under an overpass, with benches, stairs, flats and ramps. Shaded, and usually quieter than the central spots.', array['stairs', 'rail', 'manual-pad', 'ramp']::text[]),
  ('via-favencia', 'Via Favència (Guineueta)', 'Barcelona', 'Spain', 41.44325, 2.17093, 'skatepark', 'active', 'Transition paradise in Nou Barris: three bowls, a long snake run and a street zone with ledges and rails.', array['ledge', 'stairs', 'rail', 'bowl']::text[]),
  ('baro-de-viver', 'Baró de Viver (Trinitat)', 'Barcelona', 'Spain', 41.4499, 2.19981, 'skatepark', 'active', 'Beginner-friendly park below the Trinitat interchange, with banks, rails, manual pads and smooth, flowing concrete.', array['rail', 'bank', 'manual-pad', 'gap', 'ramp', 'bowl']::text[]),
  ('la-marina', 'La Marina Skatepark', 'Barcelona', 'Spain', 41.35649, 2.1407, 'skatepark', 'active', 'Opened in 2019, 3,000 m² for all levels: a large street section with stairs, rails and hubbas, and a bowl with a spine. Good lights at night.', array['stairs', 'rail', 'hubba', 'bowl']::text[]),
  ('agora', 'Skate Agora', 'Badalona', 'Spain', 41.45666, 2.26192, 'skatepark', 'active', 'Street plaza opposite the beach, 5,000 m², designed by California Skateparks and opened in 2015. Hubbas, rails and quarter pipes.', array['stairs', 'rail', 'hubba', 'ramp']::text[]),
  ('can-zam', 'Can Zam Skatepark', 'Santa Coloma de Gramenet', 'Spain', 41.45416, 2.20262, 'skatepark', 'active', 'Concrete skatepark on Avinguda Pallaresa, across the river from Baró de Viver.', array[]::text[]),
  ('cornella', 'Cornellà Skatepark', 'Cornellà de Llobregat', 'Spain', 41.3575, 2.07163, 'skatepark', 'active', 'Street course that flows around a central transition area, with a vert wall and very smooth ledges.', array['ledge']::text[]),
  ('el-prat', 'El Prat Skatepark', 'El Prat de Llobregat', 'Spain', 41.32771, 2.08867, 'skatepark', 'active', 'Over 2,000 m² in Jardins de la Ribera: a competition-style street course, a large bowl and space for beginners.', array['bowl']::text[])
on conflict (id) do update set
  name = excluded.name,
  city = excluded.city,
  country = excluded.country,
  lat = excluded.lat,
  lng = excluded.lng,
  type = excluded.type,
  status = excluded.status,
  description = excluded.description,
  obstacles = excluded.obstacles,
  updated_at = now();
delete from public.spots where origin = 'curated' and id <> all (array['macba', 'universitat', 'sants', 'espanya-industrial', 'paral-lel', 'auditori', 'arc-de-triomf', 'ciutadella', 'barceloneta-bank', 'odissea', 'hotel-w', 'barceloneta-seafront', 'picnic-diy', 'mar-bella', 'forum-skatepark', 'forum-plaza', 'forum-waves', 'les-corts', 'via-favencia', 'baro-de-viver', 'la-marina', 'agora', 'can-zam', 'cornella', 'el-prat']::text[]);
commit;
