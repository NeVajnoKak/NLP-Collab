package main
import "github.com/gin-gonic/gin"
func main(){ r:=gin.Default(); r.GET("/",func(c *gin.Context){c.JSON(200,gin.H{"message":"nlp-project backend is ready","framework":"Gin"})}); r.GET("/health",func(c *gin.Context){c.JSON(200,gin.H{"status":"ok","service":"back","framework":"gin"})}); _=r.Run(":8000") }
