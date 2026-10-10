#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "LodoCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UAnimMontage;
class ULodoInventoryComponent;
class ALodoInteractable;
class ALodoReadable;
class ALodoWaterBody;

/** Ações de travessia contextuais. Não existe pulo livre: Espaço só faz algo quando o mundo permite. */
UENUM(BlueprintType)
enum class ELodoTraversal : uint8
{
	None,
	Climb,      // subir numa borda
	Vault,      // pular por cima de obstáculo baixo e fino
	Drop,       // pendurar na borda e soltar
	Jump,       // saltar um vão marcado com giz
};

USTRUCT(BlueprintType)
struct FLodoContext
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly, Category = "LODO")
	ELodoTraversal Type = ELodoTraversal::None;

	/** Posição final dos pés. */
	UPROPERTY(BlueprintReadOnly, Category = "LODO")
	FVector Target = FVector::ZeroVector;

	/** Ponto de passagem (topo do obstáculo, borda). */
	UPROPERTY(BlueprintReadOnly, Category = "LODO")
	FVector Mid = FVector::ZeroVector;

	UPROPERTY(BlueprintReadOnly, Category = "LODO")
	FString Label;

	/** Texto de dica quando não dá (ex.: "Alto demais"). */
	UPROPERTY(BlueprintReadOnly, Category = "LODO")
	FString Hint;

	bool bLandsInWater = false;
};

struct FLodoFeedLine
{
	FString Text;
	float Age = 0.f;
};

UCLASS(config = Game)
class LODO_API ALodoCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ALodoCharacter();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	ULodoInventoryComponent* GetInventory() const { return Inventory; }
	void PushFeed(const FString& Text);
	void OpenReadable(ALodoReadable* Readable);

	// --- leitura pelo HUD -------------------------------------------------
	const FLodoContext& GetContext() const { return Context; }
	ALodoInteractable* GetFocus() const { return Focus; }
	float GetHoldProgress() const { return HoldProgress; }
	bool IsAiming() const { return bAiming; }
	bool IsSwimming() const { return bSwimming; }
	bool IsInventoryOpen() const { return bInventoryOpen; }
	bool IsBusy() const { return Action.Type != ELodoTraversal::None; }
	ALodoReadable* GetReading() const { return Reading; }
	const TArray<FLodoFeedLine>& GetFeed() const { return Feed; }
	bool ShowHelp() const { return bShowHelp; }

	// --- ajustes (editáveis no Blueprint filho) ---------------------------
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Movimento")
	float JogSpeed = 340.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Movimento")
	float SprintSpeed = 560.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Movimento")
	float CrouchSpeed = 170.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Movimento")
	float AimSpeed = 180.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Movimento")
	float SwimSpeed = 170.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Movimento")
	float WadeSpeedFactor = 0.6f;

	/** Bordas entre estes valores (cm acima dos pés) podem ser escaladas. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float MinClimbHeight = 45.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float MaxClimbHeight = 235.f;

	/** Saindo da água a borda pode estar até esta altura acima dos pés. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float MaxClimbFromWater = 195.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float MaxVaultHeight = 115.f;

	/** Quedas maiores que isto não acontecem andando: precisa de Espaço (pendurar e soltar). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float EdgeGuardDrop = 120.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float MaxDropHeight = 460.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Travessia")
	float MaxWaterDropHeight = 800.f;

	/** Profundidade a partir da qual deixa de andar e passa a nadar. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Agua")
	float WadeDepth = 110.f;

	/** Quanto os pés ficam abaixo da superfície nadando. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Agua")
	float SwimFeetDepth = 130.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	FVector ShoulderOffset = FVector(0.f, 55.f, 65.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	FVector AimShoulderOffset = FVector(0.f, 62.f, 58.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	float CameraDistance = 260.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	float AimCameraDistance = 115.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	float CameraFOV = 70.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	float AimFOV = 52.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Camera")
	float MouseSensitivity = 0.35f;

	/** Animações opcionais de travessia (se vazias, o movimento acontece sem montage). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Animacao")
	TObjectPtr<UAnimMontage> ClimbMontage;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Animacao")
	TObjectPtr<UAnimMontage> VaultMontage;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Animacao")
	TObjectPtr<UAnimMontage> DropMontage;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "LODO|Animacao")
	TObjectPtr<UAnimMontage> JumpMontage;

	/** Chamado ao iniciar uma travessia: use no Blueprint para tocar animações e sons. */
	UFUNCTION(BlueprintImplementableEvent, Category = "LODO")
	void OnTraversalStarted(ELodoTraversal Type, float Duration);

protected:
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "LODO")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "LODO")
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "LODO")
	TObjectPtr<ULodoInventoryComponent> Inventory;

	/** Boneco provisório (aparece só se não houver malha esquelética). */
	UPROPERTY(VisibleAnywhere, Category = "LODO")
	TObjectPtr<UStaticMeshComponent> PlaceholderBody;

	UPROPERTY(VisibleAnywhere, Category = "LODO")
	TObjectPtr<UStaticMeshComponent> PlaceholderHead;

	UPROPERTY(VisibleAnywhere, Category = "LODO")
	TObjectPtr<UStaticMeshComponent> PlaceholderCap;

	UPROPERTY(VisibleAnywhere, Category = "LODO")
	TObjectPtr<UStaticMeshComponent> PlaceholderVisor;

private:
	struct FActionState
	{
		ELodoTraversal Type = ELodoTraversal::None;
		FVector P0, P1, P2;
		double Duration = 0.0;
		double Elapsed = 0.0;
		double ArcHeight = 0.0;
		bool bLandsInWater = false;
	};

	void HandleInput(float Dt);
	void UpdateCamera(float Dt);
	void UpdateWater(float Dt);
	void UpdateContext();
	void UpdateInteraction(float Dt);
	void UpdateAction(float Dt);
	void StartAction(const FLodoContext& Ctx);
	void FinishAction();
	void TryLoadDefaultMesh();

	FVector FeetLocation() const;
	bool TraceDown(const FVector& From, float Distance, FHitResult& Out) const;
	bool CapsuleFits(const FVector& FeetPos, bool bCrouched) const;
	/** Altura de pouso abaixo de um ponto (chão ou superfície de água). */
	bool FindLanding(const FVector& At, double& OutZ, bool& bWater) const;
	ALodoWaterBody* WaterAt(const FVector& P) const;

	FLodoContext Context;
	FActionState Action;

	UPROPERTY()
	TObjectPtr<ALodoInteractable> Focus;

	UPROPERTY()
	TObjectPtr<ALodoInteractable> LastFocus;

	UPROPERTY()
	TObjectPtr<ALodoReadable> Reading;

	float HoldProgress = 0.f;
	bool bConsumedInteractKey = false;
	bool bCrouchToggled = false;

	bool bAiming = false;
	bool bSprinting = false;
	bool bRightShoulder = true;
	bool bSwimming = false;
	bool bWading = false;
	bool bInventoryOpen = false;
	bool bShowHelp = true;
	bool bHasMoveInput = false;
	FVector MoveDir = FVector::ForwardVector;
	FTransform StartTransform;

	TArray<FLodoFeedLine> Feed;
};
