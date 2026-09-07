import * as dotenv from "dotenv";
import * as fs from "node:fs";
import * as path from "node:path";

const repoRoot = process.cwd();
const prodEnv = path.join(repoRoot, ".env.production");
if (fs.existsSync(prodEnv)) {
  dotenv.config({ path: prodEnv });
} else {
  dotenv.config({ path: path.join(repoRoot, ".env.production.example") });
}

process.env.NODE_ENV = process.env.NODE_ENV ?? "development";

const DRY_RUN = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
const CREATE_INVENTORY = process.env.CREATE_INVENTORY === "1" || process.env.CREATE_INVENTORY === "true";

const PRODUCT_ROWS = [
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "4", price: "9.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "8", price: "19.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "12", price: "25.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "16", price: "32.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "24", price: "46.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "28", price: "52.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "32", price: "57.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil", dose: "25mg", classification: "POM", packSize: "64", price: "109.99", condition: "Erectile Dysfunction" },
  { product: "Priligy", dose: "30mg", classification: "POM", packSize: "6 tablets", price: "45.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "30mg", classification: "POM", packSize: "12 tablets", price: "91.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "30mg", classification: "POM", packSize: "18 tablets", price: "137.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "60mg", classification: "POM", packSize: "3 tablets", price: "31.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "60mg", classification: "POM", packSize: "6 tablets", price: "55.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "60mg", classification: "POM", packSize: "9 tablets", price: "84.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "60mg", classification: "POM", packSize: "12 tablets", price: "112.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "60mg", classification: "POM", packSize: "15 tablets", price: "141.99", condition: "Premature Ejaculation" },
  { product: "Priligy", dose: "60mg", classification: "POM", packSize: "18 tablets", price: "168.99", condition: "Premature Ejaculation" },
  { product: "Propecia", dose: "1mg", classification: "POM", packSize: "4 Week Supply (28 tablets)", price: "58.99", condition: "Hair Loss" },
  { product: "Propecia", dose: "1mg", classification: "POM", packSize: "8 Week Supply (56 tablets)", price: "105.99", condition: "Hair Loss" },
  { product: "Propecia", dose: "1mg", classification: "POM", packSize: "12 Week Supply (84 tablets)", price: "158.99", condition: "Hair Loss" },
  { product: "Propecia", dose: "1mg", classification: "POM", packSize: "24 Week Supply (168 tablets)", price: "282.99", condition: "Hair Loss" },
  { product: "Finasteride", dose: "1mg", classification: "POM", packSize: "4 Week Supply (28 tablets)", price: "18.99", condition: "Hair Loss" },
  { product: "Finasteride", dose: "1mg", classification: "POM", packSize: "8 Week Supply (56 tablets)", price: "35.99", condition: "Hair Loss" },
  { product: "Finasteride", dose: "1mg", classification: "POM", packSize: "12 Week Supply (84 tablets)", price: "51.99", condition: "Hair Loss" },
  { product: "Finasteride", dose: "1mg", classification: "POM", packSize: "24 Week Supply (168 tablets)", price: "101.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Foam", dose: "5% minoxidil", classification: "P", packSize: "3x73ml (3 Months)", price: "67.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Foam", dose: "5% minoxidil", classification: "P", packSize: "6x73ml (6 Months)", price: "134.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Foam", dose: "5% minoxidil", classification: "P", packSize: "9x73ml (9 Months)", price: "194.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Foam", dose: "5% minoxidil", classification: "P", packSize: "12x73ml (12 Months)", price: "249.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Solution", dose: "minoxidil", classification: "P", packSize: "3 Months (3 x 60ml)", price: "67.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Solution", dose: "minoxidil", classification: "P", packSize: "6 Months (6 x 60ml)", price: "134.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Solution", dose: "minoxidil", classification: "P", packSize: "9 Months (9 x 60ml)", price: "194.99", condition: "Hair Loss" },
  { product: "Regaine Extra Strength Solution", dose: "minoxidil", classification: "P", packSize: "12 Months (12 x 60ml)", price: "249.99", condition: "Hair Loss" },
  { product: "Vitabiotics Perfectil Extra Support", dose: "", classification: "GSL", packSize: "1 month supply (60 tablets)", price: "15.99", condition: "Hair Loss" },
  { product: "Vitabiotics Perfectil Extra Support", dose: "", classification: "GSL", packSize: "2 month supply (120 tablets)", price: "30.99", condition: "Hair Loss" },
  { product: "Vitabiotics Perfectil Extra Support", dose: "", classification: "GSL", packSize: "3 month supply (180 tablets)", price: "44.99", condition: "Hair Loss" },
  { product: "Sumatriptan", dose: "50mg", classification: "POM", packSize: "6 tablets", price: "15.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "50mg", classification: "POM", packSize: "12 tablets", price: "29.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "50mg", classification: "POM", packSize: "18 tablets", price: "34.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "50mg", classification: "POM", packSize: "24 tablets", price: "57.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "100mg", classification: "POM", packSize: "6 tablets", price: "22.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "100mg", classification: "POM", packSize: "12 tablets", price: "45.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "100mg", classification: "POM", packSize: "18 tablets", price: "68.99", condition: "Migraine" },
  { product: "Sumatriptan", dose: "100mg", classification: "POM", packSize: "24 tablets", price: "91.99", condition: "Migraine" },
  { product: "Imigran", dose: "50mg", classification: "POM", packSize: "6 tablets", price: "39.99", condition: "Migraine" },
  { product: "Imigran", dose: "50mg", classification: "POM", packSize: "12 tablets", price: "79.99", condition: "Migraine" },
  { product: "Imigran", dose: "50mg", classification: "POM", packSize: "18 tablets", price: "114.99", condition: "Migraine" },
  { product: "Imigran", dose: "50mg", classification: "POM", packSize: "24 tablets", price: "149.99", condition: "Migraine" },
  { product: "Rizatriptan", dose: "10mg", classification: "POM", packSize: "3 tablets", price: "11.99", condition: "Migraine" },
  { product: "Rizatriptan", dose: "10mg", classification: "POM", packSize: "6 tablets", price: "19.99", condition: "Migraine" },
  { product: "Rizatriptan", dose: "10mg", classification: "POM", packSize: "9 tablets", price: "26.99", condition: "Migraine" },
  { product: "Rizatriptan", dose: "10mg", classification: "POM", packSize: "12 tablets", price: "33.99", condition: "Migraine" },
  { product: "Maxalt / Maxalt Melt", dose: "10mg", classification: "POM", packSize: "3 tablets", price: "28.99", condition: "Migraine" },
  { product: "Maxalt / Maxalt Melt", dose: "10mg", classification: "POM", packSize: "6 tablets", price: "44.99", condition: "Migraine" },
  { product: "Maxalt / Maxalt Melt", dose: "10mg", classification: "POM", packSize: "9 tablets", price: "64.99", condition: "Migraine" },
  { product: "Maxalt / Maxalt Melt", dose: "10mg", classification: "POM", packSize: "12 tablets", price: "84.99", condition: "Migraine" },
  { product: "Zolmitriptan", dose: "2.5mg", classification: "POM", packSize: "6 tablets", price: "24.99", condition: "Migraine" },
  { product: "Zolmitriptan", dose: "2.5mg", classification: "POM", packSize: "12 tablets", price: "47.99", condition: "Migraine" },
  { product: "Zolmitriptan", dose: "5mg", classification: "POM", packSize: "6 tablets", price: "26.99", condition: "Migraine" },
  { product: "Zolmitriptan", dose: "5mg", classification: "POM", packSize: "12 tablets", price: "49.99", condition: "Migraine" },
  { product: "Zolmitriptan", dose: "5mg", classification: "POM", packSize: "18 tablets", price: "74.99", condition: "Migraine" },
  { product: "Zolmitriptan", dose: "5mg", classification: "POM", packSize: "24 tablets", price: "96.99", condition: "Migraine" },
  { product: "Zomig Rapimelt", dose: "2.5mg", classification: "POM", packSize: "6 tablets", price: "34.99", condition: "Migraine" },
  { product: "Zomig Rapimelt", dose: "2.5mg", classification: "POM", packSize: "12 tablets", price: "64.99", condition: "Migraine" },
  { product: "Zomig Rapimelt", dose: "5mg", classification: "POM", packSize: "6 tablets", price: "34.99", condition: "Migraine" },
  { product: "Zomig Rapimelt", dose: "5mg", classification: "POM", packSize: "12 tablets", price: "64.99", condition: "Migraine" },
  { product: "Imigran Nasal Spray", dose: "20mg", classification: "POM", packSize: "2 Nasal Sprays", price: "24.99", condition: "Migraine" },
  { product: "Imigran Nasal Spray", dose: "20mg", classification: "POM", packSize: "6 Nasal Sprays", price: "54.99", condition: "Migraine" },
  { product: "Imigran Nasal Spray", dose: "20mg", classification: "POM", packSize: "12 Nasal Sprays", price: "99.99", condition: "Migraine" },
  { product: "Levonorgestrel", dose: "1.5mg", classification: "P", packSize: "1 tablet", price: "17.99", condition: "Emergency Contraception" },
  { product: "Levonorgestrel", dose: "1.5mg", classification: "P", packSize: "2 tablets", price: "35.98", condition: "Emergency Contraception" },
  { product: "Aciclovir", dose: "400mg", classification: "POM", packSize: "1 Outbreak (15 tablets)", price: "19.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Aciclovir", dose: "400mg", classification: "POM", packSize: "2 Outbreaks (30 tablets)", price: "24.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Aciclovir", dose: "400mg", classification: "POM", packSize: "3 Outbreaks (45 tablets)", price: "29.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Aciclovir", dose: "400mg", classification: "POM", packSize: "3 Month Suppression (168 tablets)", price: "49.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir", dose: "500mg", classification: "POM", packSize: "1 Outbreak (10 tablets)", price: "39.95", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir", dose: "500mg", classification: "POM", packSize: "2 Outbreak (20 tablets)", price: "69.95", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir", dose: "500mg", classification: "POM", packSize: "3 Outbreak (30 tablets)", price: "89.95", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir", dose: "500mg", classification: "POM", packSize: "3 Month Suppression (84 tablets)", price: "219.00", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex", dose: "500mg", classification: "POM", packSize: "1 Outbreak (10 tablets)", price: "34.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex", dose: "500mg", classification: "POM", packSize: "2 Outbreak (20 tablets)", price: "64.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex", dose: "500mg", classification: "POM", packSize: "3 Outbreak (30 tablets)", price: "104.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex", dose: "500mg", classification: "POM", packSize: "3 Month Suppression (84 tablets)", price: "219.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Aciclovir (Cold Sore)", dose: "400mg", classification: "POM", packSize: "15 tablets", price: "19.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Aciclovir (Cold Sore)", dose: "400mg", classification: "POM", packSize: "30 tablets", price: "24.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Aciclovir (Cold Sore)", dose: "400mg", classification: "POM", packSize: "45 tablets", price: "29.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir (Cold Sore)", dose: "500mg", classification: "POM", packSize: "8 tablets", price: "32.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir (Cold Sore)", dose: "500mg", classification: "POM", packSize: "16 tablets", price: "56.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valaciclovir (Cold Sore)", dose: "500mg", classification: "POM", packSize: "24 tablets", price: "78.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex (Cold Sore)", dose: "500mg", classification: "POM", packSize: "8 tablets", price: "28.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex (Cold Sore)", dose: "500mg", classification: "POM", packSize: "16 tablets", price: "56.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Valtrex (Cold Sore)", dose: "500mg", classification: "POM", packSize: "24 tablets", price: "84.99", condition: "Cold Sores / Genital Herpes" },
  { product: "Telfast", dose: "120mg", classification: "P", packSize: "1 Month (30 Tablets)", price: "19.99", condition: "Hayfever / Allergies" },
  { product: "Telfast", dose: "120mg", classification: "P", packSize: "2 Month (60 Tablets)", price: "29.99", condition: "Hayfever / Allergies" },
  { product: "Telfast", dose: "120mg", classification: "P", packSize: "3 Month (90 Tablets)", price: "39.99", condition: "Hayfever / Allergies" },
  { product: "Telfast", dose: "180mg", classification: "P", packSize: "1 Month (30 tablets)", price: "19.99", condition: "Hayfever / Allergies" },
  { product: "Telfast", dose: "180mg", classification: "P", packSize: "2 Month (60 tablets)", price: "30.99", condition: "Hayfever / Allergies" },
  { product: "Telfast", dose: "180mg", classification: "P", packSize: "3 Month (90 tablets)", price: "40.99", condition: "Hayfever / Allergies" },
  { product: "Fexofenadine", dose: "120mg", classification: "P", packSize: "1 Month (30 tablets)", price: "16.99", condition: "Hayfever / Allergies" },
  { product: "Fexofenadine", dose: "120mg", classification: "P", packSize: "2 Month (60 tablets)", price: "25.99", condition: "Hayfever / Allergies" },
  { product: "Fexofenadine", dose: "120mg", classification: "P", packSize: "3 Month (90 tablets)", price: "36.99", condition: "Hayfever / Allergies" },
  { product: "Fexofenadine", dose: "180mg", classification: "P", packSize: "1 Month (30 tablets)", price: "17.99", condition: "Hayfever / Allergies" },
  { product: "Fexofenadine", dose: "180mg", classification: "P", packSize: "2 Month (60 tablets)", price: "27.99", condition: "Hayfever / Allergies" },
  { product: "Fexofenadine", dose: "180mg", classification: "P", packSize: "3 Month (90 tablets)", price: "37.99", condition: "Hayfever / Allergies" },
  { product: "Piriteze Tablets", dose: "10mg", classification: "GSL", packSize: "1 month (30 Tablets)", price: "8.99", condition: "Hayfever / Allergies" },
  { product: "Piriteze Tablets", dose: "10mg", classification: "GSL", packSize: "2 month (60 Tablets)", price: "17.98", condition: "Hayfever / Allergies" },
  { product: "Piriteze Tablets", dose: "10mg", classification: "GSL", packSize: "3 month (90 Tablets)", price: "26.97", condition: "Hayfever / Allergies" },
  { product: "Cetirizine", dose: "10mg", classification: "GSL", packSize: "1 month (30 Tablets)", price: "1.99", condition: "Hayfever / Allergies" },
  { product: "Cetirizine", dose: "10mg", classification: "GSL", packSize: "2 month (60 Tablets)", price: "3.98", condition: "Hayfever / Allergies" },
  { product: "Cetirizine", dose: "10mg", classification: "GSL", packSize: "3 month (90 Tablets)", price: "5.97", condition: "Hayfever / Allergies" },
  { product: "Colofac IBS", dose: "135mg", classification: "POM", packSize: "15 tablets", price: "5.45", condition: "IBS" },
  { product: "Colofac IBS", dose: "135mg", classification: "POM", packSize: "100 tablets", price: "12.45", condition: "IBS" },
  { product: "Metronidazole", dose: "400mg", classification: "POM", packSize: "14 x 400mg", price: "16.99", condition: "Bacterial Vaginosis" },
  { product: "Metronidazole", dose: "400mg", classification: "POM", packSize: "5 x 400mg (single dose)", price: "14.00", condition: "Bacterial Vaginosis" },
  { product: "Zidoval", dose: "0.75%", classification: "POM", packSize: "1 x 40g", price: "22.00", condition: "Bacterial Vaginosis" },
  { product: "Nitrofurantoin", dose: "100mg", classification: "POM", packSize: "6 capsules", price: "15.99", condition: "UTI" },
  { product: "Norethisterone", dose: "5mg", classification: "POM", packSize: "30 tablets (7 day delay)", price: "16.99", condition: "Period Delay" },
  { product: "Norethisterone", dose: "5mg", classification: "POM", packSize: "60 tablets (17 day delay)", price: "26.99", condition: "Period Delay" },
  { product: "ellaOne", dose: "30mg", classification: "P", packSize: "1 tablet", price: "26.99", condition: "Emergency Contraception" },
  { product: "Levonelle", dose: "1.5mg", classification: "P", packSize: "1 tablet", price: "22.49", condition: "Emergency Contraception" },
  { product: "Levonelle", dose: "1.5mg", classification: "P", packSize: "2 tablets", price: "39.98", condition: "Emergency Contraception" },
  { product: "Fluconazole", dose: "150mg", classification: "P", packSize: "1 capsule", price: "3.99", condition: "Vaginal Thrush" },
  { product: "Fluconazole", dose: "150mg", classification: "P", packSize: "2 capsules", price: "5.99", condition: "Vaginal Thrush" },
  { product: "Fluconazole", dose: "150mg", classification: "P", packSize: "3 capsules", price: "6.99", condition: "Vaginal Thrush" },
  { product: "Diflucan", dose: "150mg", classification: "P", packSize: "1 capsule", price: "20.99", condition: "Vaginal Thrush" },
  { product: "Diflucan", dose: "150mg", classification: "P", packSize: "2 capsules", price: "40.99", condition: "Vaginal Thrush" },
  { product: "Diflucan", dose: "150mg", classification: "P", packSize: "3 capsules", price: "57.99", condition: "Vaginal Thrush" },
  { product: "Canesten Duo", dose: "fluconazole+cream", classification: "P", packSize: "1 treatment", price: "13.99", condition: "Vaginal Thrush" },
  { product: "Canesten Duo", dose: "fluconazole+cream", classification: "P", packSize: "2 treatments", price: "27.98", condition: "Vaginal Thrush" },
  { product: "Canesten Combi", dose: "clotrimazole", classification: "GSL", packSize: "1 treatment", price: "13.45", condition: "Vaginal Thrush" },
  { product: "Canesten Combi", dose: "clotrimazole", classification: "GSL", packSize: "2 treatments", price: "26.90", condition: "Vaginal Thrush" },
  { product: "Canesten External Cream", dose: "1%", classification: "GSL", packSize: "1 treatment", price: "4.99", condition: "Vaginal Thrush" },
  { product: "Canesten External Cream", dose: "1%", classification: "GSL", packSize: "2 treatments", price: "9.98", condition: "Vaginal Thrush" },
  { product: "Clotrimazole External Cream", dose: "1%", classification: "GSL", packSize: "1 treatment", price: "3.49", condition: "Vaginal Thrush" },
  { product: "Clotrimazole External Cream", dose: "1%", classification: "GSL", packSize: "2 treatments", price: "6.49", condition: "Vaginal Thrush" },
  { product: "Clotrimazole External Cream", dose: "1%", classification: "GSL", packSize: "3 treatments", price: "9.99", condition: "Vaginal Thrush" },
  { product: "Canesten Internal Cream", dose: "10%", classification: "GSL", packSize: "1 treatment", price: "8.99", condition: "Vaginal Thrush" },
  { product: "Canesten Internal Cream", dose: "10%", classification: "GSL", packSize: "2 treatments", price: "17.98", condition: "Vaginal Thrush" },
  { product: "Canesten Pessary", dose: "500mg", classification: "GSL", packSize: "1 treatment", price: "8.29", condition: "Vaginal Thrush" },
  { product: "Canesten Pessary", dose: "500mg", classification: "GSL", packSize: "2 treatments", price: "15.99", condition: "Vaginal Thrush" },
  { product: "Doxycycline", dose: "100mg", classification: "POM", packSize: "14 capsules", price: "13.99", condition: "Acne" },
  { product: "Aldara", dose: "5%", classification: "POM", packSize: "12 sachets", price: "69.95", condition: "Genital Warts" },
  { product: "Aldara", dose: "5%", classification: "POM", packSize: "24 sachets", price: "134.98", condition: "Genital Warts" },
  { product: "Aldara", dose: "5%", classification: "POM", packSize: "36 sachets", price: "194.85", condition: "Genital Warts" },
  { product: "Aldara", dose: "5%", classification: "POM", packSize: "48 sachets", price: "259.80", condition: "Genital Warts" },
  { product: "Emla", dose: "5%", classification: "P", packSize: "5g", price: "4.90", condition: "Local Anaesthetic" },
  { product: "Duac", dose: "5% gel", classification: "POM", packSize: "1 x 30g", price: "24.99", condition: "Acne" },
  { product: "Duac", dose: "5% gel", classification: "POM", packSize: "2 x 30g", price: "44.99", condition: "Acne" },
  { product: "Duac", dose: "5% gel", classification: "POM", packSize: "3 x 30g", price: "63.99", condition: "Acne" },
  { product: "Duac", dose: "3% gel", classification: "POM", packSize: "1 x 30g", price: "24.99", condition: "Acne" },
  { product: "Duac", dose: "3% gel", classification: "POM", packSize: "2 x 30g", price: "44.99", condition: "Acne" },
  { product: "Duac", dose: "3% gel", classification: "POM", packSize: "3 x 30g", price: "63.99", condition: "Acne" },
  { product: "Epiduo", dose: "gel", classification: "POM", packSize: "1 x 45g", price: "33.00", condition: "Acne" },
  { product: "Epiduo", dose: "gel", classification: "POM", packSize: "2 x 45g", price: "62.00", condition: "Acne" },
  { product: "Differin (Cream)", dose: "adapalene", classification: "POM", packSize: "1 Tube", price: "33.00", condition: "Acne" },
  { product: "Differin (Cream)", dose: "adapalene", classification: "POM", packSize: "2 Tubes", price: "62.00", condition: "Acne" },
  { product: "Differin (Cream)", dose: "adapalene", classification: "POM", packSize: "3 Tubes", price: "85.00", condition: "Acne" },
  { product: "Differin (Gel)", dose: "adapalene", classification: "POM", packSize: "1 x 45g", price: "33.00", condition: "Acne" },
  { product: "Differin (Gel)", dose: "adapalene", classification: "POM", packSize: "2 x 45g", price: "62.00", condition: "Acne" },
  { product: "Differin (Gel)", dose: "adapalene", classification: "POM", packSize: "3 x 45g", price: "85.00", condition: "Acne" },
  { product: "Treclin", dose: "gel", classification: "POM", packSize: "1 x 30g", price: "39.99", condition: "Acne" },
  { product: "Treclin", dose: "gel", classification: "POM", packSize: "2 x 30g", price: "74.99", condition: "Acne" },
  { product: "Treclin", dose: "gel", classification: "POM", packSize: "3 x 30g", price: "109.99", condition: "Acne" },
  { product: "Hydrocortisone", dose: "1%", classification: "P", packSize: "15g", price: "4.40", condition: "Eczema / Skin Irritation" },
  { product: "Dermol 500", dose: "", classification: "GSL", packSize: "500ml", price: "8.40", condition: "Eczema / Skin Irritation" },
  { product: "Curanail Loceryl", dose: "amorolfine 5% (3ml)", classification: "P", packSize: "1 x 3ml", price: "18.99", condition: "Fungal Nail Infection" },
  { product: "Curanail Loceryl", dose: "amorolfine 5% (5ml)", classification: "P", packSize: "1 x 5ml", price: "24.99", condition: "Fungal Nail Infection" },
  { product: "Soolantra Cream", dose: "ivermectin 1%", classification: "POM", packSize: "1 x 45g", price: "41.99", condition: "Rosacea" },
  { product: "Nasonex", dose: "mometasone furoate", classification: "POM", packSize: "1 Spray", price: "29.99", condition: "Hayfever / Allergies" },
  { product: "Mometasone Furoate", dose: "nasal spray", classification: "POM", packSize: "1 Spray", price: "9.99", condition: "Hayfever / Allergies" },
  { product: "Sodium Cromoglicate Eye Drops", dose: "2%", classification: "GSL", packSize: "1 x 13.5ml", price: "7.49", condition: "Hayfever / Allergies" },
  { product: "Opticrom Eye Drops", dose: "2%", classification: "GSL", packSize: "1 x 10ml", price: "4.99", condition: "Hayfever / Allergies" },
  { product: "Beclometasone Nasal Spray", dose: "0.05%", classification: "P", packSize: "1 x 200 sprays", price: "4.99", condition: "Hayfever / Allergies" },
  { product: "Beconase Nasal Spray", dose: "0.05%", classification: "P", packSize: "1 x 200 sprays", price: "6.99", condition: "Hayfever / Allergies" },
  { product: "Omeprazole", dose: "20mg", classification: "P", packSize: "14 capsules", price: "8.99", condition: "Acid Reflux / Heartburn" },
  { product: "Omeprazole", dose: "20mg", classification: "P", packSize: "28 capsules", price: "16.99", condition: "Acid Reflux / Heartburn" },
  { product: "Losec (capsules)", dose: "20mg", classification: "P", packSize: "28 capsules", price: "29.99", condition: "Acid Reflux / Heartburn" },
  { product: "Losec MUPS (dispersible)", dose: "20mg", classification: "P", packSize: "28 dispersible tablets", price: "29.99", condition: "Acid Reflux / Heartburn" },
  { product: "Lansoprazole (capsules)", dose: "15mg", classification: "P", packSize: "14 capsules", price: "8.99", condition: "Acid Reflux / Heartburn" },
  { product: "Lansoprazole (capsules)", dose: "15mg", classification: "P", packSize: "28 capsules", price: "16.99", condition: "Acid Reflux / Heartburn" },
  { product: "Lansoprazole (orodispersible)", dose: "15mg", classification: "P", packSize: "14 tablets", price: "13.49", condition: "Acid Reflux / Heartburn" },
  { product: "Lansoprazole (orodispersible)", dose: "15mg", classification: "P", packSize: "28 tablets", price: "22.99", condition: "Acid Reflux / Heartburn" },
  { product: "Nexium (Esomeprazole)", dose: "20mg", classification: "POM", packSize: "28 tablets", price: "39.99", condition: "Acid Reflux / Heartburn" },
  { product: "Pantoprazole", dose: "20mg", classification: "POM", packSize: "14 tablets", price: "14.99", condition: "Acid Reflux / Heartburn" },
  { product: "Pantoprazole", dose: "20mg", classification: "POM", packSize: "28 tablets", price: "19.99", condition: "Acid Reflux / Heartburn" },
  { product: "Pyrocalm", dose: "20mg", classification: "P", packSize: "14 tablets", price: "8.49", condition: "Acid Reflux / Heartburn" },
  { product: "Buscopan IBS Relief", dose: "10mg", classification: "GSL", packSize: "40 tablets", price: "8.95", condition: "IBS" },
  { product: "Colpermin IBS Relief", dose: "peppermint oil 0.2ml", classification: "GSL", packSize: "20 capsules", price: "6.95", condition: "IBS" },
  { product: "Alverine Citrate", dose: "60mg", classification: "P", packSize: "100 capsules", price: "8.95", condition: "IBS" },
  { product: "Tamiflu", dose: "75mg", classification: "POM", packSize: "1 Course (10 Capsules)", price: "39.99", condition: "Flu" },
  { product: "Tamiflu", dose: "75mg", classification: "POM", packSize: "2 Courses (20 Capsules)", price: "69.99", condition: "Flu" },
  { product: "Tamiflu", dose: "75mg", classification: "POM", packSize: "3 Courses (30 Capsules)", price: "89.99", condition: "Flu" },
  { product: "Tamiflu", dose: "75mg", classification: "POM", packSize: "4 Courses (40 Capsules)", price: "114.99", condition: "Flu" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "1 Week (16 tablets)", price: "49.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "10 Days (19 tablets)", price: "57.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "2 Week (23 tablets)", price: "69.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "3 Week (30 tablets)", price: "84.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "4 Week (37 tablets)", price: "99.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "6 Week (51 tablets)", price: "126.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "8 Week (65 tablets)", price: "157.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "10 Week (79 tablets)", price: "188.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "12 Week (93 tablets)", price: "219.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "6 Month (193 tablets)", price: "440.99", condition: "Malaria Prevention" },
  { product: "Malarone", dose: "", classification: "POM", packSize: "12 months", price: "799.00", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "1 Week (16 tablets)", price: "41.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "10 Days (19 tablets)", price: "47.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "2 Week (23 tablets)", price: "57.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "2.5 Weeks (27 tablets)", price: "65.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "3 Week (30 tablets)", price: "70.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "4 Week (37 tablets)", price: "89.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "6 Week (51 tablets)", price: "115.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "8 Week (65 tablets)", price: "144.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "10 Week (79 tablets)", price: "172.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "12 Week (93 tablets)", price: "199.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "6 Months (193 tablets)", price: "390.99", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "9 Months (280 tablets)", price: "565.00", condition: "Malaria Prevention" },
  { product: "Generic Malarone (Atovaquone/Proguanil)", dose: "", classification: "POM", packSize: "12 Months", price: "750.00", condition: "Malaria Prevention" },
  { product: "Melatonin", dose: "3mg", classification: "POM", packSize: "30 tablets", price: "25.00", condition: "Sleep" },
  { product: "Syncrodin", dose: "3mg", classification: "POM", packSize: "30 tablets", price: "25.00", condition: "Sleep" },
  { product: "Wegovy Pen", dose: "0.25mg", classification: "POM", packSize: "1 pen (4 doses)", price: "69.99", condition: "Weight Loss" },
  { product: "Wegovy Pen", dose: "0.5mg", classification: "POM", packSize: "1 pen (4 doses)", price: "79.99", condition: "Weight Loss" },
  { product: "Wegovy Pen", dose: "1mg", classification: "POM", packSize: "1 pen and 4 disposable needles", price: "109.99", condition: "Weight Loss" },
  { product: "Wegovy Pen", dose: "1.7mg", classification: "POM", packSize: "1 pen (4 doses)", price: "139.99", condition: "Weight Loss" },
  { product: "Wegovy Pen", dose: "2.4mg", classification: "POM", packSize: "1 pen (4 doses)", price: "159.99", condition: "Weight Loss" },
  { product: "Wegovy Pen", dose: "7.2mg", classification: "POM", packSize: "4 x single dose pens", price: "239.99", condition: "Weight Loss" },
  { product: "Wegovy Pill", dose: "1.5mg", classification: "POM", packSize: "30 tablets", price: "59.99", condition: "Weight Loss" },
  { product: "Wegovy Pill", dose: "4mg", classification: "POM", packSize: "30 tablets", price: "79.00", condition: "Weight Loss" },
  { product: "Wegovy Pill", dose: "9mg", classification: "POM", packSize: "30 tablets", price: "119.00", condition: "Weight Loss" },
  { product: "Wegovy Pill", dose: "25mg", classification: "POM", packSize: "30 tablets", price: "159.00", condition: "Weight Loss" },
  { product: "Foundayo Pill (Orforglipron)", dose: "0.8mg", classification: "POM", packSize: "30 tablets", price: "59.99", condition: "Weight Loss" },
  { product: "Foundayo Pill (Orforglipron)", dose: "2.5mg", classification: "POM", packSize: "30 tablets", price: "79.00", condition: "Weight Loss" },
  { product: "Foundayo Pill (Orforglipron)", dose: "5.5mg", classification: "POM", packSize: "30 tablets", price: "99.00", condition: "Weight Loss" },
  { product: "Foundayo Pill (Orforglipron)", dose: "9mg", classification: "POM", packSize: "30 tablets", price: "119.00", condition: "Weight Loss" },
  { product: "Foundayo Pill (Orforglipron)", dose: "14.5mg", classification: "POM", packSize: "30 tablets", price: "139.00", condition: "Weight Loss" },
  { product: "Foundayo Pill (Orforglipron)", dose: "17.2mg", classification: "POM", packSize: "30 tablets", price: "159.00", condition: "Weight Loss" },
  { product: "Orlistat (Generic)", dose: "120mg", classification: "POM", packSize: "2 weeks (42 capsules)", price: "21.99", condition: "Weight Loss" },
  { product: "Orlistat (Generic)", dose: "120mg", classification: "POM", packSize: "4 weeks (84 capsules)", price: "38.99", condition: "Weight Loss" },
  { product: "Orlistat (Generic)", dose: "120mg", classification: "POM", packSize: "8 weeks (168 capsules)", price: "74.99", condition: "Weight Loss" },
  { product: "Orlistat (Generic)", dose: "120mg", classification: "POM", packSize: "12 weeks (252 capsules)", price: "109.99", condition: "Weight Loss" },
  { product: "Xenical (Branded Orlistat)", dose: "120mg", classification: "POM", packSize: "2 weeks (42 capsules)", price: "51.99", condition: "Weight Loss" },
  { product: "Xenical (Branded Orlistat)", dose: "120mg", classification: "POM", packSize: "4 weeks (84 capsules)", price: "68.99", condition: "Weight Loss" },
  { product: "Xenical (Branded Orlistat)", dose: "120mg", classification: "POM", packSize: "8 weeks (168 capsules)", price: "79.99", condition: "Weight Loss" },
  { product: "Xenical (Branded Orlistat)", dose: "120mg", classification: "POM", packSize: "12 weeks (252 capsules)", price: "119.99", condition: "Weight Loss" },
  { product: "Opatanol Eye Drops", dose: "1mg/ml", classification: "POM", packSize: "1 x 5ml", price: "6.99", condition: "Hayfever / Allergies" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "4 tablets", price: "9.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "8 tablets", price: "19.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "12 tablets", price: "25.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "16 tablets", price: "32.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "24 tablets", price: "46.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "28 tablets", price: "52.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "32 tablets", price: "57.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "25mg", classification: "POM", packSize: "64 tablets", price: "109.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "4 tablets", price: "16.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "8 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "12 tablets", price: "39.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "16 tablets", price: "49.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "24 tablets", price: "69.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "28 tablets", price: "79.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "32 tablets", price: "89.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "50mg", classification: "POM", packSize: "64 tablets", price: "139.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "4 tablets", price: "19.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "8 tablets", price: "34.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "12 tablets", price: "49.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "16 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "24 tablets", price: "79.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "28 tablets", price: "89.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "32 tablets", price: "99.99", condition: "Erectile Dysfunction" },
  { product: "Sildenafil (generic Viagra)", dose: "100mg", classification: "POM", packSize: "64 tablets", price: "159.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "2.5mg", classification: "POM", packSize: "1 Month (28 tablets)", price: "22.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "2.5mg", classification: "POM", packSize: "2 Months (56 tablets)", price: "44.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "2.5mg", classification: "POM", packSize: "3 Months (84 tablets)", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "5mg", classification: "POM", packSize: "1 Month (28 tablets)", price: "26.24", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "5mg", classification: "POM", packSize: "2 Months (56 tablets)", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "5mg", classification: "POM", packSize: "3 Months (84 tablets)", price: "78.74", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "4 tablets", price: "14.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "8 tablets", price: "22.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "12 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "16 tablets", price: "37.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "24 tablets", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "28 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "32 tablets", price: "67.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "10mg", classification: "POM", packSize: "64 tablets", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "4 tablets", price: "14.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "8 tablets", price: "22.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "12 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "16 tablets", price: "37.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "24 tablets", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "28 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "32 tablets", price: "67.49", condition: "Erectile Dysfunction" },
  { product: "Tadalafil (Generic Cialis)", dose: "20mg", classification: "POM", packSize: "64 tablets", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "2.5mg", classification: "POM", packSize: "1 Month (28 tablets)", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "2.5mg", classification: "POM", packSize: "2 Months (56 tablets)", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "2.5mg", classification: "POM", packSize: "3 Months (84 tablets)", price: "149.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "5mg", classification: "POM", packSize: "1 Month (28 tablets)", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "5mg", classification: "POM", packSize: "2 Months (56 tablets)", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "5mg", classification: "POM", packSize: "3 Months (84 tablets)", price: "149.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "4 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "8 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "12 tablets", price: "89.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "16 tablets", price: "119.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "24 tablets", price: "172.49", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "28 tablets", price: "202.49", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "10mg", classification: "POM", packSize: "32 tablets", price: "224.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "4 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "8 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "12 tablets", price: "89.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "16 tablets", price: "119.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "24 tablets", price: "172.49", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "28 tablets", price: "202.49", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "32 tablets", price: "224.99", condition: "Erectile Dysfunction" },
  { product: "Cialis", dose: "20mg", classification: "POM", packSize: "64 tablets", price: "449.98", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "4 tablets", price: "16.49", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "8 tablets", price: "25.49", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "12 tablets", price: "38.24", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "16 tablets", price: "50.99", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "24 tablets", price: "74.99", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "28 tablets", price: "89.99", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "32 tablets", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Viagra Connect", dose: "50mg", classification: "P", packSize: "64 tablets", price: "202.49", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "4 tablets", price: "12.74", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "8 tablets", price: "22.49", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "12 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "16 tablets", price: "37.49", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "24 tablets", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "28 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "32 tablets", price: "67.49", condition: "Erectile Dysfunction" },
  { product: "Viagra", dose: "50mg", classification: "POM", packSize: "64 tablets", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Cialis Together", dose: "10mg", classification: "POM", packSize: "4 pack", price: "15.74", condition: "Erectile Dysfunction" },
  { product: "Cialis Together", dose: "10mg", classification: "POM", packSize: "8 pack", price: "26.99", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "50mg", classification: "POM", packSize: "4 tablets", price: "18.74", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "50mg", classification: "POM", packSize: "8 tablets", price: "37.49", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "50mg", classification: "POM", packSize: "12 tablets", price: "48.74", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "50mg", classification: "POM", packSize: "16 tablets", price: "67.49", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "50mg", classification: "POM", packSize: "24 tablets", price: "97.49", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "50mg", classification: "POM", packSize: "32 tablets", price: "127.49", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "100mg", classification: "POM", packSize: "4 tablets", price: "21.74", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "100mg", classification: "POM", packSize: "8 tablets", price: "41.24", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "100mg", classification: "POM", packSize: "12 tablets", price: "59.99", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "100mg", classification: "POM", packSize: "16 tablets", price: "74.99", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "100mg", classification: "POM", packSize: "24 tablets", price: "112.49", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "100mg", classification: "POM", packSize: "32 tablets", price: "149.99", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "200mg", classification: "POM", packSize: "4 tablets", price: "27.74", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "200mg", classification: "POM", packSize: "8 tablets", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "200mg", classification: "POM", packSize: "12 tablets", price: "78.74", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "200mg", classification: "POM", packSize: "16 tablets", price: "101.24", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "200mg", classification: "POM", packSize: "24 tablets", price: "149.99", condition: "Erectile Dysfunction" },
  { product: "Spedra (Avanafil)", dose: "200mg", classification: "POM", packSize: "32 tablets", price: "202.49", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "5mg", classification: "POM", packSize: "4 tablets", price: "22.49", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "5mg", classification: "POM", packSize: "8 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "5mg", classification: "POM", packSize: "12 tablets", price: "44.99", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "5mg", classification: "POM", packSize: "16 tablets", price: "52.49", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "5mg", classification: "POM", packSize: "32 tablets", price: "82.49", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "10mg", classification: "POM", packSize: "4 tablets", price: "26.24", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "10mg", classification: "POM", packSize: "8 tablets", price: "37.49", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "10mg", classification: "POM", packSize: "12 tablets", price: "56.24", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "10mg", classification: "POM", packSize: "16 tablets", price: "71.24", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "10mg", classification: "POM", packSize: "32 tablets", price: "131.24", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "20mg", classification: "POM", packSize: "4 tablets", price: "29.99", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "20mg", classification: "POM", packSize: "8 tablets", price: "56.24", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "20mg", classification: "POM", packSize: "12 tablets", price: "82.49", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "20mg", classification: "POM", packSize: "16 tablets", price: "104.99", condition: "Erectile Dysfunction" },
  { product: "Vardenafil", dose: "20mg", classification: "POM", packSize: "32 tablets", price: "194.99", condition: "Erectile Dysfunction" },
  { product: "VaxAid Deluxe ED Pump Kit", dose: "5 inches", classification: "Medical device", packSize: "1 kit", price: "179.99", condition: "Erectile Dysfunction" },
  { product: "VaxAid Deluxe ED Pump Kit", dose: "7 inches", classification: "Medical device", packSize: "1 kit", price: "179.99", condition: "Erectile Dysfunction" },
  { product: "VaxAid Deluxe ED Pump Kit", dose: "9 inches", classification: "Medical device", packSize: "1 kit", price: "179.99", condition: "Erectile Dysfunction" },
  { product: "Naproxen", dose: "250mg", classification: "POM", packSize: "28 tablets", price: "12.99", condition: "Pain Relief" },
  { product: "Dalacin", dose: "2%", classification: "POM", packSize: "-", price: null, condition: "Bacterial Vaginosis" },
  { product: "Warticon Solution", dose: "0.5%", classification: "POM", packSize: "-", price: null, condition: "Genital Warts" },
  { product: "Ovex", dose: "mebendazole 100mg", classification: "GSL", packSize: "-", price: null, condition: "Threadworm" },
  { product: "Lateral Flow Test", dose: "Covid-19", classification: "GSL", packSize: "-", price: null, condition: "Diagnostics" },
  { product: "Nytol", dose: "", classification: "GSL", packSize: "-", price: null, condition: "Sleep" },
  { product: "Aldara (genital warts)", dose: "5%", classification: "POM", packSize: "12 sachets", price: "69.95", condition: "Genital Warts" },
  { product: "Aldara (genital warts)", dose: "5%", classification: "POM", packSize: "24 sachets", price: "134.98", condition: "Genital Warts" },
  { product: "Aldara (genital warts)", dose: "5%", classification: "POM", packSize: "36 sachets", price: "194.85", condition: "Genital Warts" },
  { product: "Aldara (genital warts)", dose: "5%", classification: "POM", packSize: "48 sachets", price: "259.80", condition: "Genital Warts" },
  { product: "Mounjaro Pen", dose: "2.5mg", classification: "POM", packSize: "1 pen (4 doses)", price: "139.99", condition: "Weight Loss" },
  { product: "Mounjaro Pen", dose: "5mg", classification: "POM", packSize: "1 pen (4 doses)", price: "149.99", condition: "Weight Loss" },
  { product: "Mounjaro Pen", dose: "7.5mg", classification: "POM", packSize: "1 pen (4 doses)", price: "209.99", condition: "Weight Loss" },
  { product: "Mounjaro Pen", dose: "10mg", classification: "POM", packSize: "1 pen (4 doses)", price: "239.99", condition: "Weight Loss" },
  { product: "Mounjaro Pen", dose: "12.5mg", classification: "POM", packSize: "1 pen (4 doses)", price: "259.99", condition: "Weight Loss" },
  { product: "Mounjaro Pen", dose: "15mg", classification: "POM", packSize: "1 pen (4 doses)", price: "269.99", condition: "Weight Loss" },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/%/g, "percent")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface Row {
  product: string;
  dose: string;
  classification: string;
  packSize: string;
  price: string | null;
  condition: string;
}

interface Variant {
  dose: string;
  packSize: string;
  price: string;
}

interface ProductGroup {
  key: string;
  name: string;
  condition: string;
  prescription: boolean;
  variants: Variant[];
}

export async function seedProducts() {
  console.info("→ Seeding product catalog from product dataset...");
  const rows = PRODUCT_ROWS as Row[];
  const groups = new Map<string, ProductGroup>();

  for (const row of rows) {
    const productKey =
      row.dose && row.dose !== "-" ? `${row.product} ${row.dose}` : row.product;
    let g = groups.get(productKey);
    if (!g) {
      g = {
        key: productKey,
        name: productKey,
        condition: row.condition,
        prescription: false,
        variants: [],
      };
      groups.set(productKey, g);
    }
    g.condition = row.condition || g.condition;
    if (row.classification.toUpperCase() === "POM") g.prescription = true;
    if (row.price) {
      g.variants.push({
        dose: row.dose === "-" ? "" : row.dose,
        packSize: row.packSize,
        price: row.price,
      });
    }
  }

  if (DRY_RUN) {
    const cats = new Set<string>();
    let pc = 0;
    let vc = 0;
    for (const g of groups.values()) {
      if (g.variants.length === 0) continue;
      pc++;
      vc += g.variants.length;
      cats.add(slugify(g.condition) || "uncategorized");
    }
    console.log(
      `DRY RUN - no database writes performed. Would upsert products=${pc} variants=${vc} categories/treatments=${cats.size}`,
    );
    return;
  }

  const { db } = await import("./client");
  const { products, productVariants, categories, treatments, treatmentProducts, inventory } =
    await import("./schema");

  const seenCategories = new Set<string>();
  const seenTreatments = new Set<string>();
  const usedSkus = new Set<string>();
  const usedSlugs = new Set<string>();
  let productCount = 0;
  let variantCount = 0;
  let categoryCount = 0;
  let treatmentCount = 0;
  let treatmentProductLinkCount = 0;
  let inventoryCount = 0;

  for (const g of groups.values()) {
    if (g.variants.length === 0) continue;
    const catSlug = slugify(g.condition) || "uncategorized";
    const [cat] = await db
      .insert(categories)
      .values({ name: g.condition || "Uncategorized", slug: catSlug })
      .onConflictDoUpdate({
        target: categories.slug,
        set: { name: g.condition || "Uncategorized" },
      })
      .returning();
    if (!seenCategories.has(catSlug)) {
      seenCategories.add(catSlug);
      categoryCount++;
    }

    if (!cat) continue;

    const [treatment] = await db
      .insert(treatments)
      .values({
        name: g.condition || "General Treatment",
        slug: catSlug,
        description: `Confidential clinical consultation and doctor-reviewed treatment for ${g.condition || "general health"}.`,
        categoryId: cat.id,
        status: "active",
      })
      .onConflictDoUpdate({
        target: treatments.slug,
        set: {
          name: g.condition || "General Treatment",
          categoryId: cat.id,
          status: "active",
          updatedAt: new Date(),
        },
      })
      .returning();
    if (!seenTreatments.has(catSlug)) {
      seenTreatments.add(catSlug);
      treatmentCount++;
    }

    const prodSlugBase = slugify(g.name);
    let prodSlug = prodSlugBase;
    let ps = 1;
    while (usedSlugs.has(prodSlug)) prodSlug = `${prodSlugBase}-${ps++}`;
    usedSlugs.add(prodSlug);
    const [prod] = await db
      .insert(products)
      .values({
        name: g.name,
        slug: prodSlug,
        description: "",
        isPrescriptionOnly: g.prescription,
        categoryId: cat.id,
        status: "active",
      })
      .onConflictDoUpdate({
        target: products.slug,
        set: {
          name: g.name,
          isPrescriptionOnly: g.prescription,
          categoryId: cat.id,
          status: "active",
          updatedAt: new Date(),
        },
      })
      .returning();
    if (!prod) continue;
    productCount++;

    if (treatment && prod) {
      await db
        .insert(treatmentProducts)
        .values({
          treatmentId: treatment.id,
          productId: prod.id,
        })
        .onConflictDoNothing();
      treatmentProductLinkCount++;
    }

    for (const v of g.variants) {
      let sku = slugify(`${g.name}-${v.packSize || v.dose || "default"}`);
      let i = 1;
      while (usedSkus.has(sku))
        sku = `${slugify(g.name)}-${v.packSize || v.dose || "default"}-${i++}`;
      usedSkus.add(sku);

      const [variant] = await db
        .insert(productVariants)
        .values({
          productId: prod.id,
          sku,
          strength: v.dose || null,
          packSize: v.packSize,
          price: v.price,
          status: "active",
        })
        .onConflictDoUpdate({
          target: productVariants.sku,
          set: {
            productId: prod.id,
            strength: v.dose || null,
            packSize: v.packSize,
            price: v.price,
            status: "active",
            updatedAt: new Date(),
          },
        })
        .returning();
      if (!variant) continue;
      variantCount++;

      if (CREATE_INVENTORY) {
        await db
          .insert(inventory)
          .values({ variantId: variant.id, quantity: 100, lowStockThreshold: 10 })
          .onConflictDoNothing();
        inventoryCount++;
      }
    }
  }

  console.info(
    `✓ Product catalog seed complete (dryRun=${DRY_RUN}). products=${productCount} variants=${variantCount} categories=${categoryCount} treatments=${treatmentCount} links=${treatmentProductLinkCount} inventory=${inventoryCount}`,
  );
}

if (typeof require !== "undefined" && require.main === module) {
  seedProducts()
    .then(async () => {
      const { db } = await import("./client");
      const client = (db as unknown as { $client?: { end?: () => Promise<void> } }).$client;
      if (client?.end) await client.end();
      process.exit(0);
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}

