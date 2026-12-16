CREATE TABLE managed_products (
    product_id text PRIMARY KEY REFERENCES products (id),
    brand text NOT NULL,
    flavor text NOT NULL DEFAULT '',
    packaging text NOT NULL,
    volume_ml integer NOT NULL CHECK (volume_ml BETWEEN 1 AND 100000),
    image bytea NOT NULL CHECK (octet_length(image) BETWEEN 1 AND 2097152)
);
