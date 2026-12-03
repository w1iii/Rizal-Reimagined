-- Mirrors scripts/pg-local.mjs for the Docker alternative. Local development only.
CREATE ROLE rizal_migrator LOGIN PASSWORD 'migrator';
CREATE ROLE rizal_api LOGIN PASSWORD 'api';
CREATE DATABASE rizal_dev OWNER rizal_migrator;
CREATE DATABASE rizal_test OWNER rizal_migrator;
