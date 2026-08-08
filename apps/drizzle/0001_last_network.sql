CREATE TABLE "product_attribute_number" (
	"product_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" numeric NOT NULL,
	CONSTRAINT "product_attribute_number_product_id_key_pk" PRIMARY KEY("product_id","key")
);
--> statement-breakpoint
CREATE TABLE "product_variant_rollup" (
	"product_id" uuid NOT NULL,
	"currency" text NOT NULL,
	"min_price_minor" integer NOT NULL,
	"compare_at_minor" integer,
	"stock_quantity" integer DEFAULT 0 NOT NULL,
	"variant_count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "product_variant_rollup_product_id_currency_pk" PRIMARY KEY("product_id","currency")
);
--> statement-breakpoint
ALTER TABLE "product_translation" ADD COLUMN "search_vector" "tsvector";--> statement-breakpoint
ALTER TABLE "product_attribute_number" ADD CONSTRAINT "product_attribute_number_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variant_rollup" ADD CONSTRAINT "product_variant_rollup_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_attribute_number_idx" ON "product_attribute_number" USING btree ("key","value");--> statement-breakpoint
CREATE INDEX "product_variant_rollup_price_idx" ON "product_variant_rollup" USING btree ("currency","min_price_minor");--> statement-breakpoint
CREATE INDEX "product_variant_rollup_stock_idx" ON "product_variant_rollup" USING btree ("currency","stock_quantity");--> statement-breakpoint
CREATE INDEX "product_translation_search_idx" ON "product_translation" USING gin ("search_vector");--> statement-breakpoint
CREATE OR REPLACE FUNCTION refresh_product_variant_rollup(target uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM product_variant_rollup WHERE product_id = target;
  INSERT INTO product_variant_rollup
    (product_id, currency, min_price_minor, compare_at_minor, stock_quantity, variant_count)
  SELECT v.product_id, vp.currency,
         MIN(vp.amount_minor), MAX(vp.compare_at_minor),
         COALESCE(SUM(v.stock_quantity), 0), COUNT(v.id)
  FROM variant v
  JOIN variant_price vp ON vp.variant_id = v.id
  WHERE v.product_id = target AND v.is_active
  GROUP BY v.product_id, vp.currency;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION variant_rollup_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM refresh_product_variant_rollup(OLD.product_id);
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.product_id <> NEW.product_id THEN
    PERFORM refresh_product_variant_rollup(OLD.product_id);
  END IF;
  PERFORM refresh_product_variant_rollup(NEW.product_id);
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER variant_rollup_sync
AFTER INSERT OR DELETE OR UPDATE OF product_id, stock_quantity, is_active ON variant
FOR EACH ROW EXECUTE FUNCTION variant_rollup_sync();--> statement-breakpoint
CREATE OR REPLACE FUNCTION variant_price_rollup_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  target uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT product_id INTO target FROM variant WHERE id = OLD.variant_id;
    IF target IS NOT NULL THEN PERFORM refresh_product_variant_rollup(target); END IF;
    RETURN OLD;
  END IF;
  SELECT product_id INTO target FROM variant WHERE id = NEW.variant_id;
  IF target IS NOT NULL THEN PERFORM refresh_product_variant_rollup(target); END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER variant_price_rollup_sync
AFTER INSERT OR DELETE OR UPDATE ON variant_price
FOR EACH ROW EXECUTE FUNCTION variant_price_rollup_sync();--> statement-breakpoint
CREATE OR REPLACE FUNCTION product_attribute_number_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM product_attribute_number WHERE product_id = NEW.id;
  IF jsonb_typeof(NEW.attributes) = 'object' THEN
    INSERT INTO product_attribute_number (product_id, key, value)
    SELECT NEW.id, entry.key, (entry.value #>> '{}')::numeric
    FROM jsonb_each(NEW.attributes) AS entry
    WHERE jsonb_typeof(entry.value) = 'number';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER product_attribute_number_sync
AFTER INSERT OR UPDATE OF attributes ON product
FOR EACH ROW EXECUTE FUNCTION product_attribute_number_sync();--> statement-breakpoint
CREATE OR REPLACE FUNCTION product_translation_search_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  config regconfig;
BEGIN
  SELECT text_search_config::regconfig INTO config FROM locale WHERE code = NEW.locale;
  NEW.search_vector := to_tsvector(
    COALESCE(config, 'simple'::regconfig),
    COALESCE(NEW.name, '') || ' ' || COALESCE(NEW.summary, '')
  );
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER product_translation_search_sync
BEFORE INSERT OR UPDATE OF name, summary, locale ON product_translation
FOR EACH ROW EXECUTE FUNCTION product_translation_search_sync();--> statement-breakpoint
INSERT INTO product_variant_rollup
  (product_id, currency, min_price_minor, compare_at_minor, stock_quantity, variant_count)
SELECT v.product_id, vp.currency,
       MIN(vp.amount_minor), MAX(vp.compare_at_minor),
       COALESCE(SUM(v.stock_quantity), 0), COUNT(v.id)
FROM variant v
JOIN variant_price vp ON vp.variant_id = v.id
WHERE v.is_active
GROUP BY v.product_id, vp.currency
ON CONFLICT (product_id, currency) DO NOTHING;--> statement-breakpoint
INSERT INTO product_attribute_number (product_id, key, value)
SELECT p.id, entry.key, (entry.value #>> '{}')::numeric
FROM product p, jsonb_each(p.attributes) AS entry
WHERE jsonb_typeof(p.attributes) = 'object' AND jsonb_typeof(entry.value) = 'number'
ON CONFLICT (product_id, key) DO NOTHING;--> statement-breakpoint
UPDATE product_translation t SET search_vector = to_tsvector(
  COALESCE((SELECT l.text_search_config::regconfig FROM locale l WHERE l.code = t.locale),
           'simple'::regconfig),
  COALESCE(t.name, '') || ' ' || COALESCE(t.summary, '')
);
