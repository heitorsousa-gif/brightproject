#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "LodoInventoryComponent.generated.h"

/** Definição estática de um item. */
struct FLodoItemDef
{
	FString Name;
	int32 Max = 3;
	FString Description;
};

/** Receita de criação (em tempo real, o mundo não pausa). */
struct FLodoRecipe
{
	FName Result;
	TMap<FName, int32> Cost;
	float Time = 2.f;
	FString Description;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_ThreeParams(FLodoInventoryChanged, FName, ItemId, int32, Delta, int32, NewCount);

UCLASS(ClassGroup = (LODO), meta = (BlueprintSpawnableComponent))
class LODO_API ULodoInventoryComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	ULodoInventoryComponent();

	static const TMap<FName, FLodoItemDef>& Items();
	static const TArray<FLodoRecipe>& Recipes();
	static FString ItemName(FName Id);

	UFUNCTION(BlueprintCallable, Category = "LODO|Inventario")
	int32 Count(FName Id) const;

	/** Adiciona até o limite do item. Retorna quantos couberam. */
	UFUNCTION(BlueprintCallable, Category = "LODO|Inventario")
	int32 Add(FName Id, int32 Qty = 1);

	UFUNCTION(BlueprintCallable, Category = "LODO|Inventario")
	bool Remove(FName Id, int32 Qty = 1);

	bool CanCraft(int32 RecipeIndex) const;

	/** Inicia a criação; o tempo corre no Tick. */
	bool StartCraft(int32 RecipeIndex);
	bool IsCrafting() const { return CraftingIndex != INDEX_NONE; }
	float CraftProgress() const;
	int32 GetCraftingIndex() const { return CraftingIndex; }
	void CancelCraft();

	const TMap<FName, int32>& GetAll() const { return Contents; }

	UPROPERTY(BlueprintAssignable, Category = "LODO|Inventario")
	FLodoInventoryChanged OnChanged;

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

private:
	UPROPERTY()
	TMap<FName, int32> Contents;

	int32 CraftingIndex = INDEX_NONE;
	float CraftElapsed = 0.f;
};
