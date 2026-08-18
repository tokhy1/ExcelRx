CREATE UNIQUE INDEX "idx_coupon_usage_coupon_user" ON "coupon_usage" USING btree ("coupon_id","user_id");
