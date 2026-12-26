-- Reference/config seed. Idempotent (safe to re-run). Customs, duty and restricted-item rows are
-- needs_verification = true until a person checks them against the primary source (docs/LEGAL_TODO.md).

insert into public.countries (code, name, currency, slug, region) values
  ('IN', 'India', 'INR', 'india', 'south_asia'),
  ('US', 'USA', 'USD', 'usa', 'north_america'),
  ('GB', 'UK', 'GBP', 'uk', 'europe'),
  ('AE', 'UAE', 'AED', 'uae', 'middle_east'),
  ('SG', 'Singapore', 'SGD', 'singapore', 'asia'),
  ('CA', 'Canada', 'CAD', 'canada', 'north_america'),
  ('AU', 'Australia', 'AUD', 'australia', 'oceania'),
  ('DE', 'Germany', 'EUR', 'germany', 'europe'),
  ('FR', 'France', 'EUR', 'france', 'europe'),
  ('NL', 'Netherlands', 'EUR', 'netherlands', 'europe'),
  ('IE', 'Ireland', 'EUR', 'ireland', 'europe')
on conflict (code) do update set name = excluded.name, currency = excluded.currency, slug = excluded.slug, region = excluded.region;

-- Indian metros (metro_id = self) and satellite cities that belong to a metro.
insert into public.cities (id, country_code, name, iata, lat, lng, metro_id) values
  ('bengaluru', 'IN', 'Bengaluru', 'BLR', 12.97160, 77.59460, null),
  ('mumbai', 'IN', 'Mumbai', 'BOM', 19.07600, 72.87770, null),
  ('delhi', 'IN', 'Delhi NCR', 'DEL', 28.70410, 77.10250, null),
  ('hyderabad', 'IN', 'Hyderabad', 'HYD', 17.38500, 78.48670, null),
  ('chennai', 'IN', 'Chennai', 'MAA', 13.08270, 80.27070, null),
  ('kochi', 'IN', 'Kochi', 'COK', 9.93120, 76.26730, null),
  ('pune', 'IN', 'Pune', 'PNQ', 18.52040, 73.85670, null),
  ('kolkata', 'IN', 'Kolkata', 'CCU', 22.57260, 88.36390, null),
  ('gurugram', 'IN', 'Gurugram', null, 28.45950, 77.02660, null),
  ('noida', 'IN', 'Noida', null, 28.53550, 77.39100, null),
  ('navi-mumbai', 'IN', 'Navi Mumbai', null, 19.03300, 73.02970, null),
  ('thane', 'IN', 'Thane', null, 19.21830, 72.97810, null)
on conflict (id) do update set name = excluded.name, iata = excluded.iata, lat = excluded.lat, lng = excluded.lng;
update public.cities set metro_id = id where id in ('bengaluru', 'mumbai', 'delhi', 'hyderabad', 'chennai', 'kochi', 'pune', 'kolkata');
update public.cities set metro_id = 'delhi' where id in ('gurugram', 'noida');
update public.cities set metro_id = 'mumbai' where id in ('navi-mumbai', 'thane');

-- Departure areas abroad: where an already-bought item can be collected. Each is its own metro (New York covers nearby New Jersey).
insert into public.cities (id, country_code, name, iata, lat, lng, metro_id) values
  ('san-francisco', 'US', 'San Francisco', 'SFO', 37.62000, -122.38000, 'san-francisco'),
  ('los-angeles', 'US', 'Los Angeles', 'LAX', 33.94000, -118.41000, 'los-angeles'),
  ('seattle', 'US', 'Seattle', 'SEA', 47.45000, -122.31000, 'seattle'),
  ('new-york', 'US', 'New York', 'JFK', 40.64000, -73.78000, 'new-york'),
  ('boston', 'US', 'Boston', 'BOS', 42.37000, -71.02000, 'boston'),
  ('washington', 'US', 'Washington DC', 'IAD', 38.95000, -77.46000, 'washington'),
  ('chicago', 'US', 'Chicago', 'ORD', 41.97000, -87.91000, 'chicago'),
  ('dallas', 'US', 'Dallas', 'DFW', 32.90000, -97.04000, 'dallas'),
  ('houston', 'US', 'Houston', 'IAH', 29.99000, -95.34000, 'houston'),
  ('austin', 'US', 'Austin', 'AUS', 30.19000, -97.67000, 'austin'),
  ('atlanta', 'US', 'Atlanta', 'ATL', 33.64000, -84.43000, 'atlanta'),
  ('toronto', 'CA', 'Toronto', 'YYZ', 43.68000, -79.63000, 'toronto'),
  ('vancouver', 'CA', 'Vancouver', 'YVR', 49.19000, -123.18000, 'vancouver'),
  ('montreal', 'CA', 'Montreal', 'YUL', 45.47000, -73.74000, 'montreal'),
  ('calgary', 'CA', 'Calgary', 'YYC', 51.11000, -114.02000, 'calgary'),
  ('london', 'GB', 'London', 'LHR', 51.47000, -0.45000, 'london'),
  ('manchester', 'GB', 'Manchester', 'MAN', 53.35000, -2.28000, 'manchester'),
  ('birmingham', 'GB', 'Birmingham', 'BHX', 52.45000, -1.75000, 'birmingham'),
  ('dublin', 'IE', 'Dublin', 'DUB', 53.42000, -6.27000, 'dublin'),
  ('dubai', 'AE', 'Dubai', 'DXB', 25.25000, 55.36000, 'dubai'),
  ('abu-dhabi', 'AE', 'Abu Dhabi', 'AUH', 24.43000, 54.65000, 'abu-dhabi'),
  ('singapore', 'SG', 'Singapore', 'SIN', 1.36000, 103.99000, 'singapore'),
  ('sydney', 'AU', 'Sydney', 'SYD', -33.95000, 151.18000, 'sydney'),
  ('melbourne', 'AU', 'Melbourne', 'MEL', -37.67000, 144.84000, 'melbourne'),
  ('brisbane', 'AU', 'Brisbane', 'BNE', -27.38000, 153.12000, 'brisbane'),
  ('perth', 'AU', 'Perth', 'PER', -31.94000, 115.97000, 'perth'),
  ('frankfurt', 'DE', 'Frankfurt', 'FRA', 50.03000, 8.57000, 'frankfurt'),
  ('munich', 'DE', 'Munich', 'MUC', 48.35000, 11.79000, 'munich'),
  ('berlin', 'DE', 'Berlin', 'BER', 52.36000, 13.50000, 'berlin'),
  ('paris', 'FR', 'Paris', 'CDG', 49.01000, 2.55000, 'paris'),
  ('amsterdam', 'NL', 'Amsterdam', 'AMS', 52.31000, 4.76000, 'amsterdam')
on conflict (id) do update set name = excluded.name, iata = excluded.iata, lat = excluded.lat, lng = excluded.lng, metro_id = excluded.metro_id;

insert into public.city_aliases (city_id, alias) values
  ('bengaluru', 'bengaluru'), ('bengaluru', 'bangalore'), ('bengaluru', 'blr'), ('bengaluru', 'bengalooru'),
  ('mumbai', 'mumbai'), ('mumbai', 'bombay'), ('mumbai', 'bom'),
  ('delhi', 'delhi'), ('delhi', 'new delhi'), ('delhi', 'del'), ('delhi', 'ncr'), ('delhi', 'delhi ncr'),
  ('gurugram', 'gurugram'), ('gurugram', 'gurgaon'), ('noida', 'noida'),
  ('hyderabad', 'hyderabad'), ('hyderabad', 'hyd'), ('hyderabad', 'secunderabad'),
  ('chennai', 'chennai'), ('chennai', 'madras'), ('chennai', 'maa'),
  ('kochi', 'kochi'), ('kochi', 'cochin'), ('kochi', 'cok'), ('kochi', 'ernakulam'),
  ('pune', 'pune'), ('pune', 'poona'), ('pune', 'pnq'),
  ('kolkata', 'kolkata'), ('kolkata', 'calcutta'), ('kolkata', 'ccu'),
  ('navi-mumbai', 'navi mumbai'), ('thane', 'thane')
on conflict (alias) do nothing;

insert into public.categories (slug, name_key, default_weight_kg, carry_risk, sort) values
  ('electronics', 'electronics', 0.5, 'high_value', 10),
  ('phone', 'phone', 0.4, 'high_value', 20),
  ('laptop', 'laptop', 2.0, 'high_value', 30),
  ('watch', 'watch', 0.3, 'high_value', 40),
  ('cosmetics', 'cosmetics', 0.4, 'fragile', 50),
  ('clothing', 'clothing', 0.6, 'low', 60),
  ('shoes', 'shoes', 1.2, 'low', 70),
  ('toys', 'toys', 0.8, 'low', 80),
  ('books', 'books', 0.7, 'low', 90),
  ('supplements', 'supplements', 0.6, 'low', 100),
  ('baby', 'baby', 0.8, 'low', 110),
  ('food', 'food', 0.5, 'fragile', 120),
  ('other', 'other', 0.5, 'low', 999)
on conflict (slug) do update set name_key = excluded.name_key, default_weight_kg = excluded.default_weight_kg,
  carry_risk = excluded.carry_risk, sort = excluded.sort;

-- Baggage Rules 2026 (Notification 14/2026-Customs (N.T.), in force 2 Feb 2026). See docs/LEGAL_TODO.md #1–#4.
delete from public.customs_rules where effective_from = '2026-02-02';
insert into public.customs_rules (rule_key, passenger_class, value_paise, conditions, description, source_url, effective_from, needs_verification) values
  ('free_allowance', 'resident_or_indian_origin', 7500000, '{"mode": ["air", "sea"]}',
   'General free allowance for residents and tourists of Indian origin arriving by air or sea: ₹75,000.',
   'https://pib.gov.in/PressReleasePage.aspx?PRID=2222384', '2026-02-02', true),
  ('free_allowance', 'foreign_tourist', 2500000, '{"mode": ["air", "sea"]}',
   'General free allowance for foreign tourists: ₹25,000 (from the build brief; not yet confirmed against the notification).',
   'https://www.indiabudget.gov.in/doc/cen/cus1426.pdf', '2026-02-02', true),
  ('laptop_extra', null, null, '{"min_age": 18, "max_count": 1}',
   'One new laptop in addition to the free allowance for passengers aged 18 or over.',
   'https://bangalorecustoms.gov.in/wp-content/uploads/2026/02/cco_faq_2026.pdf', '2026-02-02', true),
  ('no_pooling', null, null, '{}',
   'Free allowances cannot be pooled across family members or other passengers.',
   'https://bangalorecustoms.gov.in/wp-content/uploads/2026/02/cco_faq_2026.pdf', '2026-02-02', true);

-- Placeholder duty rate: one baggage rate for every category until verified (LEGAL_TODO #5).
delete from public.duty_rates where effective_from = '2026-02-02';
insert into public.duty_rates (category_slug, rate_bp, cess_bp, description, source_url, effective_from, needs_verification) values
  (null, 3850, 0, 'PLACEHOLDER baggage duty estimate (38.5%) for value above the free allowance. Not verified.',
   'https://www.indiabudget.gov.in/doc/cen/cus1426.pdf', '2026-02-02', true);

-- Restricted / prohibited items. Platform policy may be stricter than the law. All need verification (LEGAL_TODO #6).
delete from public.restricted_items where effective_from = '2026-02-02';
insert into public.restricted_items (pattern, category_slug, level, reason_key, source_url, effective_from, needs_verification) values
  ('/\b(gun|pistol|rifle|revolver|ammunition|ammo|bullets?|firearms?)\b/', null, 'prohibited', 'weapons', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(taser|stun gun|pepper spray|knuckle ?dusters?|switchblade)\b/', null, 'prohibited', 'weapons', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(cocaine|heroin|cannabis|marijuana|weed|ganja|mdma|lsd|cbd|thc)\b/', null, 'prohibited', 'narcotics', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(e-?cig(arette)?s?|vapes?|vaping|juul|heated tobacco)\b/', null, 'prohibited', 'ecig', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(ivory|rhino horn|tiger (skin|bone)|pangolin|shahtoosh|coral)\b/', null, 'prohibited', 'wildlife', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(counterfeit|replica|first copy|fake (brand|designer))\b/', null, 'prohibited', 'counterfeit', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(fireworks?|explosives?|gunpowder|flares?)\b/', null, 'prohibited', 'dangerous_goods', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(live (animal|bird|plant)s?|puppy|kitten|parrot)\b/', null, 'prohibited', 'live', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(drones?|quadcopter)\b/', null, 'restricted', 'drones', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(satellite phone|sat ?phone|thuraya|iridium)\b/', null, 'restricted', 'satphone', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(gold|silver|platinum)\s+(bar|bars|biscuit|biscuits|coin|coins|bullion)\b/', null, 'restricted', 'bullion', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(prescription|antibiotics?|steroids?|insulin|melatonin|codeine|tramadol)\b/', null, 'restricted', 'medicines', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(seeds?|saplings?|bulbs?|soil)\b/', null, 'restricted', 'plants_seeds', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(meat|beef|pork|sausage|cheese)\b/', null, 'restricted', 'food_animal', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(lithium battery|power ?bank)\b/', null, 'restricted', 'batteries', 'https://www.cbic.gov.in/', '2026-02-02', true),
  ('/\b(walkie[- ]talkie|ham radio|transceiver)\b/', null, 'restricted', 'radio', 'https://www.cbic.gov.in/', '2026-02-02', true);

-- Platform fee: 10% of reward, ₹99 minimum, switched OFF during the Phase 1 free beta.
insert into public.fees_config (effective_from, fee_pct_bp, fee_min_paise, applies_in_phase1)
select '2026-12-01', 1000, 9900, false
where not exists (select 1 from public.fees_config);
