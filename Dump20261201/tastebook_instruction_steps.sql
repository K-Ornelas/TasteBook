-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: tastebook
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `instruction_steps`
--

DROP TABLE IF EXISTS `instruction_steps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `instruction_steps` (
  `step_id` int NOT NULL AUTO_INCREMENT,
  `recipe_id` int NOT NULL,
  `step_number` int NOT NULL,
  `instruction_text` text COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`step_id`),
  UNIQUE KEY `uq_recipe_step` (`recipe_id`,`step_number`),
  CONSTRAINT `instruction_steps_ibfk_1` FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`recipe_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `instruction_steps`
--

LOCK TABLES `instruction_steps` WRITE;
/*!40000 ALTER TABLE `instruction_steps` DISABLE KEYS */;
INSERT INTO `instruction_steps` VALUES (1,1,1,'Preheat oven to 350°F (175°C) and grease a 9x5 loaf pan.'),(2,1,2,'Mash bananas in a large bowl, whisk in Greek yogurt and melted butter.'),(3,1,3,'Fold in dry ingredients, pecans, and chocolate chips. Pour into pan and bake for 55 minutes.'),(4,2,1,'Boil linguine in salted water until al dente; drain and set aside.'),(5,2,2,'Sear thinly sliced flank steak in hot oil for 2-3 minutes per side until browned; transfer to a plate.'),(6,2,3,'Sauté minced garlic and green onions in the skillet, add soy sauce and sesame oil, then toss with the noodles and steak.'),(7,3,1,'Toast sourdough bread slices until golden brown and firm.'),(8,3,2,'Mash avocado with salt, pepper, and a drizzle of olive oil, then spread evenly over the toast.'),(9,3,3,'Fry eggs sunny-side up in olive oil, place on toast, and garnish with red pepper flakes.'),(10,4,1,'In a large chilled mixing bowl, combine Clamato juice, lime juice, diced tomatoes, cilantro, and jalapeños.'),(11,4,2,'Fold in chilled cooked shrimp and diced avocado gently to keep avocado intact.'),(12,4,3,'Serve chilled with salted crackers or crispy tostadas.'),(13,5,1,'Combine graham cracker crumbs with melted butter and press firmly into a 9-inch springform pan.'),(14,5,2,'Beat softened cream cheese with sugar, vanilla extract, and eggs until smooth and creamy.'),(15,5,3,'Pour filling over crust and bake at 325°F (165°C) for 50-60 minutes until center is slightly set. Chill before serving.');
/*!40000 ALTER TABLE `instruction_steps` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-01 16:54:18
