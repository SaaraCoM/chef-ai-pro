 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } }

const englishLabels = {
  "Sin gluten": "Gluten-free", "Sin lactosa": "Lactose-free", "Vegetariano": "Vegetarian", "Vegano": "Vegan",
  "Sin frutos secos": "Nut-free", "Bajo en sodio": "Low sodium", "Bajo en azúcar": "Low sugar", "Sin huevo": "Egg-free",
  "Sin soja": "Soy-free", "Sin marisco": "Shellfish-free", "Sin pescado": "Fish-free", "Sin cerdo": "Pork-free",
  "Sin alcohol": "Alcohol-free", "Mediterránea": "Mediterranean", "Bajo en carbohidratos": "Low carb", "Sin picante": "Not spicy",
  "Sartén": "Frying pan", "Olla": "Pot", "Horno": "Oven", "Microondas": "Microwave", "Batidora": "Blender",
  "Licuadora": "Liquidizer", "Procesador de alimentos": "Food processor", "Robot de cocina": "Food processor",
  "Máquina espresso": "Espresso machine", "Cafetera Dolce Gusto": "Dolce Gusto machine", "Tabla de cortar": "Cutting board",
  "Cuchillo": "Knife", "Bol": "Bowl", "Báscula": "Kitchen scale",
  "Lactosa": "Lactose", "Frutos secos": "Tree nuts", "Cacahuetes": "Peanuts", "Huevo": "Egg", "Soja": "Soy",
  "Marisco": "Shellfish", "Pescado": "Fish", "Sésamo": "Sesame", "Mostaza": "Mustard", "Sulfitos": "Sulfites",
  "Apio": "Celery", "Altramuces": "Lupin", "Moluscos": "Molluscs",
  "Pollo": "Chicken", "Huevos": "Eggs", "Cebolla": "Onion", "Ajo": "Garlic", "Tomate": "Tomato", "Patata": "Potato",
  "Arroz": "Rice", "Pasta": "Pasta", "Atún": "Tuna", "Lentejas": "Lentils", "Garbanzos": "Chickpeas",
  "Espinacas": "Spinach", "Calabacín": "Zucchini", "Pimiento": "Bell pepper", "Zanahoria": "Carrot", "Leche": "Milk",
  "Queso": "Cheese", "Yogur": "Yogurt",
  "Salmon": "Salmon", "Calabacin": "Zucchini",
  "Verduras y frutas": "Fruit and vegetables", "Carnes y pescados": "Meat and fish",
  "Lacteos y huevos": "Dairy and eggs", "Cereales, pasta y arroz": "Grains, pasta and rice",
  "Legumbres": "Legumes", "Conservas": "Canned food", "Especias y salsas": "Spices and sauces",
  "Congelados": "Frozen food", "Bebidas": "Drinks", "Panaderia": "Bakery", "Otros": "Other",
};

export function localizeDomainLabel(value, language) {
  return language === "es" ? value : _nullishCoalesce(englishLabels[value], () => ( value));
}
