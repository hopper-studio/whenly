package models

type Category struct {
	Id   string `json:"id"`
	Name string `json:"name"`
}

var Categories []Category = []Category{
	{"concert", "Концерт"},
	{"lecture", "Лекция"},
	{"exhibition", "Выставка"},
	{"sport", "Спорт"},
	{"theater", "Театр"},
	{"festival", "Фестиваль"},
	{"workshop", "Мастер-класс"},
	{"meetup", "Митап"},
	{"cinema", "Кино"},
	{"other", "Другое"},
}
