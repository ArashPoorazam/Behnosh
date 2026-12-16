ALTER TABLE managed_products
    ALTER COLUMN image DROP NOT NULL,
    ADD COLUMN background_color text CHECK (background_color ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE variants
    DROP CONSTRAINT variants_units_check,
    ADD CONSTRAINT variants_units_check CHECK (units > 0);

CREATE INDEX variants_product_id ON variants(product_id);
