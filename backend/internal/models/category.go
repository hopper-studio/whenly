package models

type Category struct {
	Id   string `json:"id"`
	Name string `json:"name"`
}

var Categories []Category = []Category{
	{"concerts", "Концерты"},
	{"workshops", "Мастер-классы"},
	{"sport", "Спорт"},
	{"humor", "Юмор"},
	{"open-days", "Дни открытых дверей"},
	{"entertainment", "Развлечения"},
	{"culture", "Культура"},
	{"exhibitions", "Выставки"},
	{"city-holidays", "Городские праздники"},
	{"cinema", "Кино"},
	{"excursions", "Экскурсии"},
}
